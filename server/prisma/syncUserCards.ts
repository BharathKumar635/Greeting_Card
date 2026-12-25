import 'dotenv/config';
import { prisma } from '../src/prisma/client';
import {
  auditUserCatalogCoverage,
  syncMissingUploadedCardsForExistingUsers,
} from '../src/services/accountService';

async function main() {
  const auditBefore = await auditUserCatalogCoverage(prisma);
  console.log('AUDIT_BEFORE:', JSON.stringify(auditBefore, null, 2));

  const syncReport = await syncMissingUploadedCardsForExistingUsers();
  console.log('CARD_INVENTORY_SYNC_REPORT:', JSON.stringify(syncReport, null, 2));
}

if (require.main === module) {
  main()
    .catch((err) => {
      console.error('Failed to sync user card inventories:', err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
