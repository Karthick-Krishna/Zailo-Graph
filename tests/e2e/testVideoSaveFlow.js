import puppeteer from 'puppeteer-core';

async function testVideoSave() {
  const browser = await puppeteer.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-web-security']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });

  page.on('console', msg => {
    console.log('[BROWSER LOG]', msg.text());
  });

  console.log('\n[Test 1] Testing Video Metadata Save on BlueStacks screen recording (tail moov)...');
  await page.goto('http://localhost:5001/video-metadata-editor', { waitUntil: 'networkidle0' });

  const fileInput = await page.$('input[type="file"]');
  await fileInput.uploadFile('F:/Zorquelz/PRODUCT IDEAS/Zailo-Graph/tests/fixtures/bluestacks_sim.mp4');
  await new Promise(r => setTimeout(r, 1500));

  // Type real keystrokes into Title input
  const titleSelector = 'input[placeholder="Add a title..."]';
  await page.waitForSelector(titleSelector);
  await page.click(titleSelector);
  await page.keyboard.type('BlueStacks Master Forensic Clip');

  // Type real keystrokes into Creator / Author input
  const authorSelector = 'input[placeholder="Creator name..."]';
  await page.waitForSelector(authorSelector);
  await page.click(authorSelector);
  await page.keyboard.type('Karthick Krishna');

  await new Promise(r => setTimeout(r, 400));

  // Click Save & Verify Metadata
  console.log('Triggering Save & Verify Metadata button...');
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const target = btns.find(b => b.textContent.includes('Save & Verify Metadata'));
    if (target) target.click();
  });

  // Wait for verified comparison table
  await page.waitForFunction(() => {
    const text = document.body.innerText;
    return text.includes('Verified Metadata Changes');
  }, { timeout: 10000 });

  const rows = await page.evaluate(() => {
    const trs = Array.from(document.querySelectorAll('table tbody tr'));
    return trs.map(tr => Array.from(tr.querySelectorAll('td')).map(td => td.textContent.trim()));
  });

  console.log('Verified Table Rows in Chrome:', JSON.stringify(rows, null, 2));

  // Assert Title and Author appear in the verified table
  const titleRow = rows.find(r => r[0].includes('Title'));
  if (!titleRow || !titleRow[2].includes('BlueStacks Master Forensic Clip')) {
    throw new Error(`FAIL: Verified Title was not displayed! Got: ${JSON.stringify(titleRow)}`);
  }
  console.log('  ✓ Verified Title in Saved Output:', titleRow[2]);

  const authorRow = rows.find(r => r[0].includes('Artist') || r[0].includes('Author'));
  if (!authorRow || !authorRow[2].includes('Karthick Krishna')) {
    throw new Error(`FAIL: Verified Author was not displayed! Got: ${JSON.stringify(authorRow)}`);
  }
  console.log('  ✓ Verified Author in Saved Output:', authorRow[2]);

  console.log('\n========================================================');
  console.log('ALL TESTS PASSED! BLUESTACKS SAVE FLOW FULLY VERIFIED!');
  console.log('========================================================\n');

  await browser.close();
}

testVideoSave().catch(err => {
  console.error('\nFAIL:', err);
  process.exit(1);
});
