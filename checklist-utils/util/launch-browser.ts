import puppeteer, { type Browser } from 'puppeteer';

const isBrowserShown = process.env.SHOW_BROWSER !== 'false';

export async function launchBrowser(): Promise<Browser> {
    return puppeteer.launch({
        channel: 'chrome',
        headless: !isBrowserShown,
        defaultViewport: { width: 1600, height: 1000 },
    });
}
