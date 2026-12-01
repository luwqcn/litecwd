import { afterEach, describe, expect, it, vi } from 'vitest';
import { getNextBackupAt, isBackupDue } from './backupSchedule';
import { normalizeS3Settings, type S3Settings } from './s3Settings';
import { triggerS3Backup } from '../api/admin/triggerS3Backup';

afterEach(() => {
	vi.unstubAllGlobals();
});

function settings(overrides: Partial<S3Settings> = {}): S3Settings {
	return normalizeS3Settings({
		autoBackupEnabled: true,
		backupFrequency: 'day',
		backupHour: 2,
		backupWeekday: 1,
		backupMonthDay: 1,
		backupRetention: 7,
		...overrides,
	});
}

describe('backup schedule', () => {
	it('normalizes legacy settings with safe defaults', () => {
		const result = normalizeS3Settings({ endpoint: ' https://s3.example.com ', backupHour: 99, backupRetention: -4 });
		expect(result.endpoint).toBe('https://s3.example.com');
		expect(result.region).toBe('auto');
		expect(result.autoBackupEnabled).toBe(false);
		expect(result.backupFrequency).toBe('day');
		expect(result.backupHour).toBe(23);
		expect(result.backupRetention).toBe(0);
	});

	it('runs once per due slot and respects the disabled switch', () => {
		const now = Date.UTC(2026, 11, 1, 18, 0);
		const config = settings();
		expect(isBackupDue(config, now, null)).toBe(true);
		expect(isBackupDue(config, now, now)).toBe(false);
		expect(isBackupDue(settings({ autoBackupEnabled: false }), now, null)).toBe(false);
	});

	it('supports every preset including weekday and month end', () => {
		const tuesday = Date.UTC(2026, 11, 1, 18, 0);
		const sunday = Date.UTC(2026, 11, 6, 18, 0);
		const monthEnd = Date.UTC(2026, 0, 30, 18, 0);

		expect(isBackupDue(settings({ backupFrequency: 'hour' }), tuesday, null)).toBe(true);
		expect(isBackupDue(settings({ backupFrequency: 'halfDay' }), tuesday, null)).toBe(true);
		expect(isBackupDue(settings({ backupFrequency: 'week', backupWeekday: 3 }), tuesday, null)).toBe(true);
		expect(isBackupDue(settings({ backupFrequency: 'week', backupWeekday: 1 }), tuesday, null)).toBe(false);
		expect(isBackupDue(settings({ backupFrequency: 'week', backupWeekday: 1 }), sunday, null)).toBe(true);
		expect(isBackupDue(settings({ backupFrequency: 'month', backupMonthDay: 31 }), monthEnd, null)).toBe(true);
	});

	it('computes the next run in UTC from Beijing wall-clock settings', () => {
		const now = Date.UTC(2026, 11, 1, 12, 30);
		expect(getNextBackupAt(settings(), now)).toBe(Date.UTC(2026, 11, 1, 18, 0));
		expect(getNextBackupAt(settings({ autoBackupEnabled: false }), now)).toBeNull();
	});
});

describe('manual S3 backup', () => {
	it('uploads a backup and records the last backup time', async () => {
		const rows: Record<string, string> = {
			s3_config: JSON.stringify({
				endpoint: 'https://s3.example.com',
				bucket: 'backups',
				accessKeyId: 'key',
				secretAccessKey: 'secret',
				region: 'auto',
				autoBackupEnabled: true,
				backupFrequency: 'day',
				backupHour: 2,
				backupWeekday: 1,
				backupMonthDay: 1,
				backupRetention: 2,
			}),
		};
		const db = {
			prepare(sql: string) {
				const statement: any = {
					args: [] as unknown[],
					bind(...args: unknown[]) {
						statement.args = args;
						return statement;
					},
					async all() {
						return { results: [] };
					},
					async first() {
						const key = statement.args[0] as string;
						return rows[key] ? { value: rows[key] } : null;
					},
					async run() {
						if (sql.includes('REPLACE INTO Settings')) {
							rows[statement.args[0] as string] = String(statement.args[1]);
						}
						return { success: true };
					},
				};
				return statement;
			},
		};

		const requests: Array<{ method: string; url: string }> = [];
		vi.stubGlobal(
			'fetch',
			async (input: RequestInfo | URL, init?: RequestInit) => {
				const request = input instanceof Request ? input : null;
				const url = request ? request.url : String(input);
				const method = init?.method ?? request?.method ?? 'GET';
				requests.push({ method, url });
				if (method === 'GET') {
					return new Response('<ListBucketResult><IsTruncated>false</IsTruncated></ListBucketResult>', { status: 200 });
				}
				return new Response('', { status: method === 'DELETE' ? 204 : 200 });
			}
		);

		const context = {
			env: { LITECWD_DB: db },
			json: vi.fn((payload, status) => ({ payload, status })),
		} as any;

		await triggerS3Backup(context);

		expect(requests.some((request) => request.method === 'PUT' && request.url.includes('litecwd-backup-'))).toBe(true);
		expect(Number(rows.s3_backup_last_at)).toBeGreaterThan(0);
		expect(context.json.mock.calls[0][0]).toMatchObject({ message: '备份成功' });
	});
});
