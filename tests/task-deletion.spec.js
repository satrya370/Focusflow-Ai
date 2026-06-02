import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:5173';
const API_KEY = 'ff_demo_1ebe3952b2cd434ba2945e8324f34342';

test.describe('Task Deletion with Active Timer', () => {
  test.beforeEach(async ({ page }) => {
    // Set API key in localStorage
    await page.goto(BASE_URL);
    await page.evaluate((apiKey) => {
      const store = {
        state: {
          apiKey: apiKey,
          user: null,
          telegramConnected: false,
          telegramChatId: null
        },
        version: 0
      };
      localStorage.setItem('focusflow-app', JSON.stringify(store));
    }, API_KEY);
    await page.reload();
    await page.waitForLoadState('networkidle');
  });

  test('UX-1: Should show warning when deleting task with active timer', async ({ page }) => {
    // Navigate to tasks page
    await page.goto(`${BASE_URL}/tasks`);
    await page.waitForLoadState('networkidle');

    // Create a new task
    await page.click('button:has-text("Tugas Baru")');
    await page.fill('input[placeholder="Judul tugas baru..."]', 'Test Task with Timer');
    await page.click('button:has-text("Simpan")');
    await page.waitForTimeout(1000);

    // Click on the task to go to detail page
    await page.click('text=Test Task with Timer');
    await page.waitForLoadState('networkidle');

    // Add a subtask
    await page.fill('input[placeholder="Tambah sub-tugas..."]', 'Test Subtask');
    await page.click('button:has-text("Tambah")');
    await page.waitForTimeout(1000);

    // Start workflow
    await page.click('button:has-text("Mulai Workflow")');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    // Go back to task detail
    await page.click('button:has-text("Kembali")');
    await page.waitForLoadState('networkidle');

    // Try to delete the task - should show warning
    page.on('dialog', async dialog => {
      expect(dialog.message()).toContain('timer aktif');
      expect(dialog.message()).toContain('Timer akan dihentikan');
      await dialog.accept();
    });

    await page.click('button[title="Hapus tugas"]');
    await page.waitForTimeout(1000);
  });

  test('UX-5: Should show toast notification after deleting task with timer', async ({ page }) => {
    // Navigate to tasks page
    await page.goto(`${BASE_URL}/tasks`);
    await page.waitForLoadState('networkidle');

    // Create a new task
    await page.click('button:has-text("Tugas Baru")');
    await page.fill('input[placeholder="Judul tugas baru..."]', 'Test Task for Toast');
    await page.click('button:has-text("Simpan")');
    await page.waitForTimeout(1000);

    // Click on the task
    await page.click('text=Test Task for Toast');
    await page.waitForLoadState('networkidle');

    // Add subtask and start workflow
    await page.fill('input[placeholder="Tambah sub-tugas..."]', 'Test Subtask');
    await page.click('button:has-text("Tambah")');
    await page.waitForTimeout(1000);
    await page.click('button:has-text("Mulai Workflow")');
    await page.waitForTimeout(2000);

    // Go back and delete
    await page.click('button:has-text("Kembali")');
    await page.waitForLoadState('networkidle');

    page.on('dialog', async dialog => {
      await dialog.accept();
    });

    await page.click('button[title="Hapus tugas"]');

    // Wait for alert with toast message
    page.on('dialog', async dialog => {
      expect(dialog.message()).toContain('Timer dihentikan');
      await dialog.accept();
    });

    await page.waitForTimeout(1000);
  });

  test('UX-6: Should redirect when navigating to deleted task workflow', async ({ page }) => {
    // Navigate to tasks page
    await page.goto(`${BASE_URL}/tasks`);
    await page.waitForLoadState('networkidle');

    // Create a task
    await page.click('button:has-text("Tugas Baru")');
    await page.fill('input[placeholder="Judul tugas baru..."]', 'Task to Delete');
    await page.click('button:has-text("Simpan")');
    await page.waitForTimeout(1000);

    // Get task ID from URL
    await page.click('text=Task to Delete');
    await page.waitForLoadState('networkidle');
    const taskUrl = page.url();
    const taskId = taskUrl.split('/').pop();

    // Delete the task
    page.on('dialog', async dialog => {
      await dialog.accept();
    });
    await page.click('button[title="Hapus tugas"]');
    await page.waitForTimeout(1000);

    // Try to navigate to deleted task's workflow
    await page.goto(`${BASE_URL}/tasks/${taskId}/workflow`);
    await page.waitForTimeout(2000);

    // Should redirect to /tasks
    expect(page.url()).toBe(`${BASE_URL}/tasks`);
  });

  test('Should not show "Masih ada sesi aktif" error after deleting task with timer', async ({ page }) => {
    // Navigate to tasks page
    await page.goto(`${BASE_URL}/tasks`);
    await page.waitForLoadState('networkidle');

    // Create first task with timer
    await page.click('button:has-text("Tugas Baru")');
    await page.fill('input[placeholder="Judul tugas baru..."]', 'Task 1');
    await page.click('button:has-text("Simpan")');
    await page.waitForTimeout(1000);

    await page.click('text=Task 1');
    await page.waitForLoadState('networkidle');
    await page.fill('input[placeholder="Tambah sub-tugas..."]', 'Subtask 1');
    await page.click('button:has-text("Tambah")');
    await page.waitForTimeout(1000);
    await page.click('button:has-text("Mulai Workflow")');
    await page.waitForTimeout(2000);

    // Go back and delete
    await page.click('button:has-text("Kembali")');
    await page.waitForLoadState('networkidle');

    page.on('dialog', async dialog => {
      await dialog.accept();
    });
    await page.click('button[title="Hapus tugas"]');
    await page.waitForTimeout(1000);

    // Create second task
    await page.click('button:has-text("Tugas Baru")');
    await page.fill('input[placeholder="Judul tugas baru..."]', 'Task 2');
    await page.click('button:has-text("Simpan")');
    await page.waitForTimeout(1000);

    await page.click('text=Task 2');
    await page.waitForLoadState('networkidle');
    await page.fill('input[placeholder="Tambah sub-tugas..."]', 'Subtask 2');
    await page.click('button:has-text("Tambah")');
    await page.waitForTimeout(1000);

    // Should be able to start workflow without error
    await page.click('button:has-text("Mulai Workflow")');
    await page.waitForTimeout(2000);

    // Verify we're on workflow page (not error)
    expect(page.url()).toContain('/workflow');
    await expect(page.locator('text=Subtask 2')).toBeVisible();
  });
});

test.describe('Manual Skip = Failed', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(BASE_URL);
    await page.evaluate((apiKey) => {
      const store = {
        state: {
          apiKey: apiKey,
          user: null,
          telegramConnected: false,
          telegramChatId: null
        },
        version: 0
      };
      localStorage.setItem('focusflow-app', JSON.stringify(store));
    }, API_KEY);
    await page.reload();
    await page.waitForLoadState('networkidle');
  });

  test('Should mark subtask as failed when manually skipped', async ({ page }) => {
    // Create task with multiple subtasks
    await page.goto(`${BASE_URL}/tasks`);
    await page.waitForLoadState('networkidle');

    await page.click('button:has-text("Tugas Baru")');
    await page.fill('input[placeholder="Judul tugas baru..."]', 'Task with Skip');
    await page.click('button:has-text("Simpan")');
    await page.waitForTimeout(1000);

    await page.click('text=Task with Skip');
    await page.waitForLoadState('networkidle');

    // Add 2 subtasks
    await page.fill('input[placeholder="Tambah sub-tugas..."]', 'Subtask 1');
    await page.click('button:has-text("Tambah")');
    await page.waitForTimeout(500);
    await page.fill('input[placeholder="Tambah sub-tugas..."]', 'Subtask 2');
    await page.click('button:has-text("Tambah")');
    await page.waitForTimeout(1000);

    // Start workflow
    await page.click('button:has-text("Mulai Workflow")');
    await page.waitForTimeout(2000);

    // Skip first subtask
    page.on('dialog', async dialog => {
      await dialog.accept();
    });
    await page.click('button:has-text("Skip")');
    await page.waitForTimeout(2000);

    // Go back to task detail
    await page.click('button:has-text("Kembali")');
    await page.waitForLoadState('networkidle');

    // Check that first subtask has "Gagal" badge (failed status)
    const subtask1 = page.locator('text=Subtask 1').locator('..');
    await expect(subtask1.locator('text=Gagal')).toBeVisible();
  });
});
