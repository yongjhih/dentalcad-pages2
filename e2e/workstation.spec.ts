import { test, expect } from '@playwright/test';

test.describe('DentalCAD Pages E2E Clinical Workstation', () => {
  test('boots cleanly into Zero-PHI 3D calibration workstation with zero console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto('/index.html', { waitUntil: 'networkidle' });
    await expect(page.locator('header')).toContainText('DENTALCAD');
    await expect(page.locator('header')).toContainText('ZERO-PHI MASKED');
    await expect(page.locator('[data-testid="dental-3d-canvas"] canvas')).toBeVisible();
    await expect(page.getByText('28-FDI ODONTOGRAM', { exact: false })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('supports Light/Dark polarity toggle, pluggable Theme Palettes, and EN/zh-TW live switching', async ({ page }) => {
    await page.goto('/index.html', { waitUntil: 'networkidle' });

    // Toggle Dark mode
    const themeToggle = page.getByRole('button', { name: /Toggle dark or light clinical theme/i });
    await themeToggle.click();
    await expect(page.locator('html')).toHaveClass(/dark/);

    // Switch pluggable Theme Palette -> Specimen Cobalt
    await page.getByRole('button', { name: /Switch theme palette/i }).click();
    await page.getByText('Specimen Cobalt').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme-preset', 'specimen-cobalt');

    // Toggle bilingual zh-TW
    await page.getByRole('button', { name: /Toggle language/i }).click();
    await expect(page.getByText('28 顆 FDI 牙位圖譜')).toBeVisible();
  });

  test('drives 6-DOF Virtual Articulator, Live Occlusogram, and 5-View Clinical Photos', async ({ page }) => {
    await page.goto('/index.html?view=iso&tab=articulator', { waitUntil: 'networkidle' });

    // Enable Live Occlusogram
    await page.getByRole('switch', { name: /Enable live occlusogram/i }).click();
    await expect(page.getByText('OCCLUSOGRAM LIVE')).toBeVisible();
    await expect(page.getByText(/mm²/).first()).toBeVisible();

    // Open mouth via vertical seekbar
    const seekbar = page.getByRole('slider', { name: /Open-bite vertical seekbar/i });
    await seekbar.fill('0.3');
    await seekbar.dispatchEvent('input');

    // Switch to 5-View Photos tab & open lightbox
    await page.getByRole('tab', { name: /Photos/i }).click();
    await expect(page.getByText('5-View Clinical Photos')).toBeVisible();
    await page.getByRole('button', { name: /Open Front in lightbox/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
  });

  test('runs 3D Model Diff comparison and 28-FDI Tooth Editor extract, undo, and prosthetic placement', async ({ page }) => {
    await page.goto('/index.html?view=upper&tab=diff', { waitUntil: 'networkidle' });

    // Enable Model Diff & verify RMSD telemetry
    await page.getByRole('switch', { name: /Enable 3D model diff/i }).click();
    await expect(page.getByText('MODEL DIFF', { exact: true })).toBeVisible();
    await expect(page.getByText(/RMSD/i)).toBeVisible();
    // Turn off Diff before entering Tooth Editor
    await page.getByRole('switch', { name: /Enable 3D model diff/i }).click();

    // Switch to 28-FDI Tooth Editor, extract #11, undo, and place prosthetic
    await page.getByRole('tab', { name: /Edit/i }).click();
    await page.getByRole('button', { name: /Extract/i }).click();
    await expect(page.getByText(/Extracted \(Healed Ridge\)/i)).toBeVisible();
    await page.getByRole('button', { name: /Undo/i }).click();
    await expect(page.getByText(/Present Crown/i)).toBeVisible();
    await page.getByRole('button', { name: /Place Library Tooth/i }).click();
    await expect(page.getByText(/Prosthetic Library/i)).toBeVisible();
  });

  test('restores URL state parameters across reload and opens Feature Tour & Ask AI drawer', async ({ page }) => {
    await page.goto(
      '/index.html?view=iso&occ=1&theme=dark&palette=surgical-teal&lang=zh-TW&tab=case',
      { waitUntil: 'networkidle' },
    );
    await expect(page.locator('html')).toHaveClass(/dark/);
    await expect(page.locator('html')).toHaveAttribute('data-theme-preset', 'surgical-teal');
    await expect(page.getByText('案件處方摘要')).toBeVisible();

    // Launch Tour dialog
    await page.getByRole('button', { name: /導覽/ }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');

    // Open Ask AI drawer & verify MCP one-click CTA
    await page.getByRole('button', { name: /詢問 AI/ }).click();
    await expect(page.getByText(/DentalCAD Ask AI/i)).toBeVisible();
    const mcpCta = page.locator('a[href*="ai-proxy/dashboard#add-url="]').first();
    await expect(mcpCta).toBeVisible();
  });

  test('serves compliant static showcase.html, docs/, mcp.html, and covpages/index.html endpoints', async ({ page }) => {
    await page.goto('/showcase.html', { waitUntil: 'networkidle' });
    await expect(page.locator('h1')).toContainText('Vendor-Neutral Clinical 3D Dental CAD');

    await page.goto('/docs/index.html', { waitUntil: 'networkidle' });
    await expect(page.locator('h1')).toContainText('DentalCAD Pages');
    await page.getByRole('button', { name: /Toggle documentation language/i }).click();
    await expect(page.locator('h1')).toContainText('3D 牙科 CAD 工作站');

    await page.goto('/mcp.html', { waitUntil: 'networkidle' });
    await expect(page.locator('h1')).toContainText('Static MCP Pages Server');
    await expect(page.locator('#mcp-catalog')).toContainText('compute_kinematics');
    await expect(page.locator('#mcp-catalog')).toContainText('control_viewer');

    await page.goto('/covpages/index.html', { waitUntil: 'networkidle' });
    await expect(page.locator('body')).toContainText('COVPAGES');
  });

  test('renders mobile 390x844 layout with zero horizontal overflow and working 3-tab switcher', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/index.html?view=front&occ=1', { waitUntil: 'networkidle' });

    const overflow = await page.evaluate(() => ({
      scrollW: document.documentElement.scrollWidth,
      clientW: document.documentElement.clientWidth,
    }));
    expect(overflow.scrollW).toBeLessThanOrEqual(overflow.clientW);

    await page.getByRole('button', { name: 'Tools' }).click();
    await expect(page.getByText('Shading & Display')).toBeVisible();

    await page.getByRole('button', { name: 'Inspector' }).click();
    await expect(page.getByText('28-FDI Odontogram')).toBeVisible();

    await page.getByRole('button', { name: '3D View' }).click();
    await expect(page.locator('[data-testid="dental-3d-canvas"] canvas')).toBeVisible();
  });
});
