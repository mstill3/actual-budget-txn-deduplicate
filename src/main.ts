import budgetApi from '@actual-app/api';
import { showConfigs, Config } from './configs.js';
import type { APIAccountEntity } from '@actual-app/api/@types/loot-core/src/server/api-models.js';
import type { TransactionEntity } from '@actual-app/api/@types/loot-core/src/types/models/index.js';


// See https://actualbudget.org/docs/api/reference

let numDupsRemoved = 0;

/**
 * Deletes duplicate transactions that have matching
 * date, payee, notes, and amount.
 *
 * Keeps the first (oldest) transaction in each group.
 */
async function deleteMatchingTxns(txns: TransactionEntity[]) {
    const txnGroups: Record<string, TransactionEntity[]> = {};

    for (const txn of txns) {
        const key = `${txn.date}-${txn.payee}-${txn.notes}-${txn.amount}`;
        txnGroups[key] ??= [];
        txnGroups[key].push(txn);
    }

    const duplicateGroups = Object.values(txnGroups).filter(
        group => group.length > 1
    );

    for (const group of duplicateGroups) {
        // Optional: keep the earliest transaction
        group.sort((a, b) => a.date.localeCompare(b.date));

        // Delete all but the first
        for (const txn of group.slice(1)) {
            console.log(`Deleting txn ${txn.id}`, txn);

            await budgetApi.deleteTransaction(txn.id);
            numDupsRemoved += 1;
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

        console.log(numDupsRemoved);

        // Close actual budget connection
        await budgetApi.shutdown();

    } catch (error) {
        console.error('Issue encountered:', error);
    }
}

main();
