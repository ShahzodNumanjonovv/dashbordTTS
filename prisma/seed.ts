import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  // A couple of example DNC entries so the block path is testable.
  await prisma.doNotCall.upsert({
    where: { phone: "+18005551234" },
    update: {},
    create: { phone: "+18005551234", reason: "Sample DNC entry" },
  });

  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
