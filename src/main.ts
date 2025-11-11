import budgetApi from '@actual-app/api';
import fs from 'fs';
import { showConfigs, Config } from './configs.js';
import type { APIAccountEntity } from '@actual-app/api/@types/loot-core/src/server/api-models.js';
import type { TransactionEntity } from '@actual-app/api/@types/loot-core/src/types/models/index.js';


// See https://actualbudget.org/docs/api/reference

/**
 * Deletes transactions that have matching date, payee, notes, payment, and deposit.
 *
 * @param {object[]} transactions - List of transactions to check.
 */
async function deleteMatchingTxns(txns: TransactionEntity[]) {
  // Group transactions by date, payee, notes, payment, and deposit
  const txnGroups: Record<string, TransactionEntity[]> = {};
//   console.log(txns);
  txns.forEach((txn) => {
    // console.log(JSON.stringify(txn));
    const key = `${txn.date}-${txn.payee}-${txn.notes}-${txn.amount}`;
    if (!txnGroups[key]) {
      txnGroups[key] = [];
    }
    txnGroups[key].push(txn);
  });

  // Identify groups with more than one transaction
  const duplicateGroups = Object.values(txnGroups).filter((group) => group.length > 1);

  // Use budgetApi to delete duplicate transactions
  for (const group of duplicateGroups) {
    // Keep the first transaction and delete the rest
    for (let i = 1; i < group.length; i++) {
      const txnToDelete = group[i];
      console.log(JSON.stringify(txnToDelete));
    //   await budgetApi.deleteTransaction(txnToDelete.id);
    }
  }
}

/** Runs the main actual budget data logic */
async function main() {
    try {
        showConfigs();

        // Initalize actual budget connection
        await budgetApi.init({
            dataDir: Config.dataDir,
            serverURL: Config.serverUrl,
            password: Config.loginPassword,
            verbose: Config.verbose
        });

        // Pull the actual budget data locally
        await budgetApi.downloadBudget(Config.syncId, {
            password: Config.e2eEncryptionPassword
        });

        // >>> Perform logic with actual budget data

        // 1. Fetch all accounts
        const accounts: APIAccountEntity[] = await budgetApi.getAccounts();
        console.log(accounts);
        for (const account of accounts) {
            console.log(account.name);

            // 2. Fetch all txns per account
            const allTxnsForAccount: TransactionEntity[] = await budgetApi.getTransactions(account.id, "1900-01-01", `${new Date().getFullYear() + 1}-01-01`);
            await deleteMatchingTxns(allTxnsForAccount);
        }

        // Close actual budget connection
        await budgetApi.shutdown();

    } catch (error) {
        console.error('Issue encountered:', error);
    }
}

main();
