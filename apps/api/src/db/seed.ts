import { nanoid } from 'nanoid';
import { createDatabase, Env } from '../db';
import { users, productTypes, categories, settings } from '../db/schema';
import { eq } from 'drizzle-orm';

export async function seedDatabase(env: Env) {
  const db = createDatabase(env);
  const now = Date.now();

  try {
    // Create default admin user
    const adminExists = await db.select().from(users).where(eq(users.email, 'admin@example.com')).get();
    if (!adminExists) {
      const { hashPassword } = await import('../utils/crypto');
      const hashedPassword = await hashPassword('admin123');
      
      await db.insert(users).values({
        id: nanoid(),
        email: 'admin@example.com',
        password: hashedPassword,
        firstName: 'Admin',
        lastName: 'User',
        role: 'super_admin',
        emailVerified: true,
        createdAt: now,
        updatedAt: now,
      });
    }

    // Create default product types
    const gameKeyTypeExists = await db.select().from(productTypes).where(eq(productTypes.slug, 'game-keys')).get();
    if (!gameKeyTypeExists) {
      await db.insert(productTypes).values({
        id: nanoid(),
        name: 'Game Keys',
        slug: 'game-keys',
        description: 'Digital game keys for various platforms',
        fieldSchema: JSON.stringify([
          {
            name: 'platform',
            label: 'Platform',
            type: 'dropdown',
            required: true,
            options: ['Steam', 'Epic Games', 'Origin', 'Uplay', 'GOG', 'Battle.net', 'Other'],
          },
          {
            name: 'region',
            label: 'Region',
            type: 'dropdown',
            required: true,
            options: ['Global', 'North America', 'Europe', 'Asia', 'South America', 'Africa', 'Oceania'],
          },
          {
            name: 'key',
            label: 'Game Key',
            type: 'text',
            required: true,
            validation: { min: 10 },
          },
          {
            name: 'instructions',
            label: 'Redemption Instructions',
            type: 'textarea',
            required: false,
          },
        ]),
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });
    }

    const topUpTypeExists = await db.select().from(productTypes).where(eq(productTypes.slug, 'top-up')).get();
    if (!topUpTypeExists) {
      await db.insert(productTypes).values({
        id: nanoid(),
        name: 'Top-Up',
        slug: 'top-up',
        description: 'In-game currency and balance top-ups',
        fieldSchema: JSON.stringify([
          {
            name: 'game',
            label: 'Game',
            type: 'dropdown',
            required: true,
            options: ['PUBG Mobile', 'Free Fire', 'Call of Duty Mobile', 'Genshin Impact', 'Other'],
          },
          {
            name: 'userId',
            label: 'User ID',
            type: 'text',
            required: true,
            placeholder: 'Enter your in-game User ID',
          },
          {
            name: 'server',
            label: 'Server',
            type: 'dropdown',
            required: false,
            options: ['Server 1', 'Server 2', 'Server 3', 'Global'],
          },
          {
            name: 'amount',
            label: 'Top-up Amount',
            type: 'number',
            required: true,
            validation: { min: 1 },
          },
        ]),
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });
    }

    // Create default categories
    const gamesCategoryExists = await db.select().from(categories).where(eq(categories.slug, 'games')).get();
    if (!gamesCategoryExists) {
      await db.insert(categories).values({
        id: nanoid(),
        name: 'Games',
        slug: 'games',
        description: 'Digital games and game keys',
        sortOrder: 1,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });
    }

    const topUpCategoryExists = await db.select().from(categories).where(eq(categories.slug, 'top-up')).get();
    if (!topUpCategoryExists) {
      await db.insert(categories).values({
        id: nanoid(),
        name: 'Top-Ups',
        slug: 'top-up',
        description: 'In-game currency and balance top-ups',
        sortOrder: 2,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });
    }

    const accountsCategoryExists = await db.select().from(categories).where(eq(categories.slug, 'accounts')).get();
    if (!accountsCategoryExists) {
      await db.insert(categories).values({
        id: nanoid(),
        name: 'Accounts',
        slug: 'accounts',
        description: 'Game accounts and profiles',
        sortOrder: 3,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });
    }

    // Create default settings
    const settingsToCreate = [
      {
        key: 'store_name',
        value: 'Game Store',
        type: 'string',
        description: 'Store name displayed throughout the site',
        updatedAt: now,
      },
      {
        key: 'store_currency',
        value: 'USD',
        type: 'string',
        description: 'Default currency for the store',
        updatedAt: now,
      },
      {
        key: 'tax_rate',
        value: '0.08',
        type: 'number',
        description: 'Default tax rate (as decimal, e.g., 0.08 for 8%)',
        updatedAt: now,
      },
      {
        key: 'email_from',
        value: 'noreply@gamestore.com',
        type: 'string',
        description: 'Default email address for sending emails',
        updatedAt: now,
      },
      {
        key: 'enable_registration',
        value: 'true',
        type: 'boolean',
        description: 'Enable user registration',
        updatedAt: now,
      },
      {
        key: 'enable_guest_checkout',
        value: 'true',
        type: 'boolean',
        description: 'Enable guest checkout',
        updatedAt: now,
      },
      {
        key: 'default_user_role',
        value: 'customer',
        type: 'string',
        description: 'Default role for new users',
        updatedAt: now,
      },
    ];

    for (const setting of settingsToCreate) {
      const existingSetting = await db.select().from(settings).where(eq(settings.key, setting.key)).get();
      if (!existingSetting) {
        await db.insert(settings).values(setting);
      }
    }

    console.log('Database seeded successfully');
    return true;
  } catch (error) {
    console.error('Database seeding failed:', error);
    return false;
  }
}