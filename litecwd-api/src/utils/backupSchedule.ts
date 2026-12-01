import type { S3Settings } from './s3Settings';

const BEIJING_OFFSET_MS = 8 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

function toBeijingDate(timestamp: number): Date {
	return new Date(timestamp + BEIJING_OFFSET_MS);
}

function daysInMonth(year: number, monthIndex: number): number {
	return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

function resolvedMonthDay(settings: S3Settings, beijingDate: Date): number {
	const last = daysInMonth(beijingDate.getUTCFullYear(), beijingDate.getUTCMonth());
	return Math.min(settings.backupMonthDay, last);
}

function beijingWeekday(beijingDate: Date): number {
	const day = beijingDate.getUTCDay();
	return day === 0 ? 7 : day;
}

function matchesFrequency(settings: S3Settings, beijingDate: Date): boolean {
	const hour = beijingDate.getUTCHours();
	switch (settings.backupFrequency) {
		case 'hour':
			return true;
		case 'halfDay':
			return hour === 2 || hour === 14;
		case 'day':
			return hour === settings.backupHour;
		case 'week':
			return hour === settings.backupHour && beijingWeekday(beijingDate) === settings.backupWeekday;
		case 'month':
			return hour === settings.backupHour && beijingDate.getUTCDate() === resolvedMonthDay(settings, beijingDate);
		default:
			return false;
	}
}

function slotStartUtc(beijingDate: Date): number {
	return Date.UTC(
		beijingDate.getUTCFullYear(),
		beijingDate.getUTCMonth(),
		beijingDate.getUTCDate(),
		beijingDate.getUTCHours() - 8,
		0,
		0,
		0
	);
}

export function isBackupDue(settings: S3Settings, now: number, lastBackupAt: number | null): boolean {
	if (!settings.autoBackupEnabled) return false;
	const beijingDate = toBeijingDate(now);
	if (!matchesFrequency(settings, beijingDate)) return false;
	const slot = slotStartUtc(beijingDate);
	return lastBackupAt === null || lastBackupAt < slot;
}

export function getNextBackupAt(settings: S3Settings, now: number): number | null {
	if (!settings.autoBackupEnabled) return null;

	const current = toBeijingDate(now);
	current.setUTCMinutes(0, 0, 0);

	for (let offset = 0; offset < 24 * 60; offset += 1) {
		const candidate = new Date(current.getTime() + offset * HOUR_MS);
		if (!matchesFrequency(settings, candidate)) continue;
		const slot = slotStartUtc(candidate);
		if (slot > now) return slot;
	}

	return null;
}
