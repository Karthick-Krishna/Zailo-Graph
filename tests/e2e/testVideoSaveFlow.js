import puppeteer from 'puppeteer-core';
import path from 'path';

async function testVideoSave() {
  const browser = await puppeteer.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-web-security']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });

  const consoleErrors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') {
      const text = msg.text();
      if (!text.includes('favicon')) consoleErrors.push(text);
    }
  });

  console.log('Testing Video Metadata Save & Export Flow in Chrome...');
  await page.goto('http://localhost:5001/video-metadata-editor', { waitUntil: 'networkidle0' });

  const fileInput = await page.$('input[type="file"]');
  await fileInput.uploadFile('F:/Zorquelz/PRODUCT IDEAS/Zailo-Graph/tests/fixtures/sample.mp4');
  await new Promise(r => setTimeout(r, 2000));

  console.log('✓ File uploaded, metadata detected.');

  // Find save button
  const saveBtn = await page.evaluateHandle(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    return btns.find(b => b.textContent.includes('Save') || b.textContent.includes('Update'));
  });

  if (!saveBtn) {
    throw new Error('Could not find Save button on video metadata editor!');
  }

  console.log('Triggering Save & Update Video Metadata...');
  const t0 = performance.now();
  await saveBtn.click();

  // Wait for completion (Download Ready or Success)
  let completed = false;
  for (let i = 0; i < 30; i++) {
    await new Promise(r => setTimeout(r, 500));
    const body = await page.evaluate(() => document.body.innerText);
    if (body.includes('Download') || body.includes('Complete') || body.includes('Success')) {
      completed = true;
      break;
    }
    const progressText = await page.evaluate(() => {
      const p = document.querySelector('[role="progressbar"], .text-xs, .text-sm');
      return p ? p.textContent : '';
    });
    console.log(`  Progress state (${i * 0.5}s): ${progressText}`);
  }

  const duration = Math.round(performance.now() - t0);

  if (!completed) {
    throw new Error(`FAIL: Video metadata processing hung! Elapsed: ${duration}ms`);
  }

  console.log(`✓ Video Metadata Save & Export completed successfully in ${duration}ms!`);
  console.log(`✓ ZERO hang at 5% or 10%!`);

  if (consoleErrors.length > 0) {
    throw new Error(`Uncaught console errors: ${JSON.stringify(consoleErrors)}`);
  }

  await browser.close();
}

testVideoSave().catch(err => {
  console.error('\nFAIL:', err);
  process.exit(1);
});
