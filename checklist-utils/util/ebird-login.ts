import type { Page } from 'puppeteer';

const LOGIN_URL = 'https://secure.birds.cornell.edu/cassso/login?service=https%3A%2F%2Febird.org%2Flogin%2Fcas%3Fportal%3Debird';

export class EbirdLoginError extends Error {
    constructor(readonly username: string) {
        super(`eBird login: failed for user ${username}`);
        this.name = 'EbirdLoginError';
    }
}

export async function loginEbird(page: Page, username: string, password: string): Promise<void> {
    console.log(`Logging in to eBird as ${username}`);
    await page.goto(LOGIN_URL, { waitUntil: 'networkidle2' });
    await page.type('#input-user-name', username);
    await page.type('#input-password', password);
    await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle2' }), page.click('#form-submit')]);
    if (!new URL(page.url()).hostname.endsWith('ebird.org')) {
        throw new EbirdLoginError(username);
    }
}

const LOGOUT_URL =
    'https://ebird.org/j_acegi_logout?logoutSuccessUrl=https://secure.birds.cornell.edu/cassso/logout?service=https://ebird.org/home?logout=true';

export class EbirdLogoutError extends Error {
    constructor(readonly finalUrl: string) {
        super(`eBird logout: did not reach the logged-out page, ended at ${finalUrl}`);
        this.name = 'EbirdLogoutError';
    }
}

export async function logoutEbird(page: Page): Promise<void> {
    console.log('Logging out of eBird');
    await page.goto(LOGOUT_URL, { waitUntil: 'networkidle2' });
    if (new URL(page.url()).searchParams.get('logout') !== 'true') {
        throw new EbirdLogoutError(page.url());
    }
}
