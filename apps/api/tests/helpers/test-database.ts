
const EXPECTED_DATABASE = "neondb";

const ALLOWED_HOSTS = new Set([
  "ep-lively-bar-be7o122s.c-9.us-east-2.aws.neon.tech",
  "ep-lively-bar-be7o122s-pooler.c-9.us-east-2.aws.neon.tech",
]);

/**
 * Prevent integration tests from running against
 * the development or any unintended database.
 */
export function assertTestDatabaseConfiguration(): void {
  if (process.env.NODE_ENV !== "test") {
    throw new Error("Database tests require NODE_ENV=test");
  }

  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is missing from the test environment",
    );
  }

  let databaseUrl: URL;

  try {
    databaseUrl = new URL(connectionString);
  } catch {
    throw new Error("The test DATABASE_URL is invalid");
  }

  if (databaseUrl.protocol !== "postgresql:") {
    throw new Error("The test database must use PostgreSQL");
  }

  if (!ALLOWED_HOSTS.has(databaseUrl.hostname)) {
    throw new Error(
      "Database safety check failed: unexpected Neon host",
    );
  }

  const databaseName = decodeURIComponent(
    databaseUrl.pathname.replace(/^\/+/, ""),
  );

  if (databaseName !== EXPECTED_DATABASE) {
    throw new Error(
      "Database safety check failed: unexpected database name",
    );
  }
}

/**
 * Remove only the test account and organisation
 * created by a specific integration test.
 */
export async function cleanupTestAccount(
  email: string,
): Promise<void> {
  // Load Prisma after the test environment has been configured.
  const { prisma } = await import("../../src/lib/prisma.js");

  await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { email },
      select: {
        id: true,
        memberships: {
          select: {
            organisationId: true,
          },
        },
      },
    });

    if (!user) {
      return;
    }

    const organisationIds = user.memberships.map(
      (membership) => membership.organisationId,
    );

    // User deletion cascades to sessions and memberships.
    await tx.user.delete({
      where: { id: user.id },
    });

    // Delete only organisations belonging to this test account.
    if (organisationIds.length > 0) {
      await tx.organisation.deleteMany({
        where: {
          id: { in: organisationIds },
        },
      });
    }
  });
}
