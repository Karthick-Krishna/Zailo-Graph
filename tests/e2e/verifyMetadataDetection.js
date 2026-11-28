import puppeteer from 'puppeteer-core';
import path from 'path';

async function runAudit() {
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

  console.log('========================================================');
  console.log('REAL BROWSER METADATA DETECTION & TAG STUDIO VERIFICATION');
  console.log('========================================================');

  // 1. Photo Metadata Detection
  console.log('\n[Audit 1] Verifying Photo Metadata & GPS Studio (/photo-metadata-editor)...');
  await page.goto('http://localhost:5001/photo-metadata-editor', { waitUntil: 'networkidle0' });

  const photoFileInput = await page.$('input[type="file"]');
  await photoFileInput.uploadFile('F:/Zorquelz/PRODUCT IDEAS/Zailo-Graph/tests/fixtures/sample.jpg');
  await new Promise(r => setTimeout(r, 2000));

  const photoBody = await page.evaluate(() => document.body.innerText);
  console.log('  Checking detected photo tags showcase...');
  if (!photoBody.includes('Original File Metadata')) {
    throw new Error('FAIL: Original File Metadata showcase banner did not appear for photo!');
  }
  if (!photoBody.includes('Sony ILCE-7RM4')) {
    throw new Error('FAIL: Camera Make/Model Sony ILCE-7RM4 was not detected in photo!');
  }
  if (!photoBody.includes('37.7749') || !photoBody.includes('-122.4194')) {
    throw new Error('FAIL: GPS coordinates were not detected in photo!');
  }
  console.log('  ✓ Photo metadata detected: Camera (Sony ILCE-7RM4), GPS (37.7749°, -122.4194°).');

  // Verify pre-filled inputs on ownership tab
  const photoInputVals = await page.$$eval('input', inputs => inputs.map(i => ({ val: i.value, placeholder: i.placeholder })));
  const authorInput = photoInputVals.find(i => i.placeholder?.includes('Creator name'));
  if (!authorInput || authorInput.val !== 'Karthick Krishna') {
    throw new Error(`FAIL: Author was not pre-filled on Ownership tab! Received: "${authorInput?.val}"`);
  }
  console.log('  ✓ Photo form input pre-filled automatically: Author = "Karthick Krishna".');

  // Click Camera tab to verify camera pre-fill
  const cameraTabBtn = await page.evaluateHandle(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    return btns.find(b => b.textContent.includes('Camera'));
  });
  if (cameraTabBtn) {
    await cameraTabBtn.click();
    await new Promise(r => setTimeout(r, 300));
    const camInputVals = await page.$$eval('input', inputs => inputs.map(i => ({ val: i.value, placeholder: i.placeholder })));
    const cameraMakeInput = camInputVals.find(i => i.placeholder?.includes('Apple, Canon, Sony'));
    if (!cameraMakeInput || cameraMakeInput.val !== 'Sony') {
      throw new Error(`FAIL: Camera Make was not pre-filled! Received: "${cameraMakeInput?.val}"`);
    }
    console.log('  ✓ Photo Camera tab pre-filled automatically: Camera Make = "Sony".');
  }

  // 2. Video Metadata Detection
  console.log('\n[Audit 2] Verifying Video Metadata & Tag Studio (/video-metadata-editor)...');
  await page.goto('http://localhost:5001/video-metadata-editor', { waitUntil: 'networkidle0' });

  const videoFileInput = await page.$('input[type="file"]');
  await videoFileInput.uploadFile('F:/Zorquelz/PRODUCT IDEAS/Zailo-Graph/tests/fixtures/sample.mp4');
  await new Promise(r => setTimeout(r, 2500));

  const videoBody = await page.evaluate(() => document.body.innerText);
  console.log('  Checking detected video tags showcase...');
  if (!videoBody.includes('Original File Metadata')) {
    throw new Error('FAIL: Original File Metadata showcase banner did not appear for video!');
  }
  if (!videoBody.includes('Zailo Graph 4K Cinematic Master')) {
    throw new Error('FAIL: Video Title "Zailo Graph 4K Cinematic Master" was not detected in MP4 container!');
  }
  if (!videoBody.includes('Karthick Krishna')) {
    throw new Error('FAIL: Video Artist "Karthick Krishna" was not detected in MP4 container!');
  }
  if (!videoBody.includes('1920×1080') || !videoBody.includes('0:15')) {
    throw new Error('FAIL: Video resolution (1920x1080) and duration (0:15) not detected!');
  }
  console.log('  ✓ Video metadata detected: Title ("Zailo Graph 4K Cinematic Master"), Artist ("Karthick Krishna"), Resolution (1920×1080), Duration (0:15).');

  // Verify pre-filled inputs in video editor
  const videoInputVals = await page.$$eval('input', inputs => inputs.map(i => ({ val: i.value, placeholder: i.placeholder })));
  const titleInput = videoInputVals.find(i => i.placeholder?.includes('Add a title'));
  if (!titleInput || titleInput.val !== 'Zailo Graph 4K Cinematic Master') {
    throw new Error(`FAIL: Video Title was not pre-filled! Received: "${titleInput?.val}"`);
  }
  console.log('  ✓ Video form input pre-filled automatically: Title = "Zailo Graph 4K Cinematic Master".');

  // 3. Error check
  console.log('\n[Audit 3] Checking DevTools Console Diagnostics...');
  if (consoleErrors.length > 0) {
    throw new Error(`FAIL: Uncaught console errors during audit: ${JSON.stringify(consoleErrors)}`);
  }
  console.log('  ✓ ZERO uncaught console errors.');

  console.log('\n========================================================');
  console.log('ALL PHOTO & VIDEO METADATA DETECTION TESTS PASSED 100%!');
  console.log('========================================================\n');

  await browser.close();
}

runAudit().catch(err => {
  console.error('\nAUDIT FAILED:', err);
  process.exit(1);
});
