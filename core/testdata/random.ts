/** Deterministic PRNG (mulberry32) so the same seed always yields the same data. */
export class Rng {
	private state: number;

	constructor(seed: number) {
		this.state = seed >>> 0;
	}

	next(): number {
		let t = (this.state = (this.state + 0x6d2b79f5) >>> 0);
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	}

	/** Integer in [min, max] inclusive */
	int(min: number, max: number): number {
		const lo = Math.ceil(Math.min(min, max));
		const hi = Math.floor(Math.max(min, max));
		return lo + Math.floor(this.next() * (hi - lo + 1));
	}

	float(min: number, max: number, decimals = 2): number {
		const f = Math.pow(10, decimals);
		return Math.round((min + this.next() * (max - min)) * f) / f;
	}

	bool(probability = 0.5): boolean {
		return this.next() < probability;
	}

	pick<T>(arr: readonly T[]): T {
		return arr[Math.floor(this.next() * arr.length)];
	}

	digits(n: number): string {
		let s = '';
		for (let i = 0; i < n; i++) s += String(this.int(0, 9));
		return s;
	}

	hex(n: number): string {
		let s = '';
		for (let i = 0; i < n; i++) s += this.int(0, 15).toString(16);
		return s;
	}
}

/** Mix a base seed and an index into a new 32-bit seed (so item N is stable regardless of count). */
export function deriveSeed(seed: number, index: number): number {
	let h = (seed ^ Math.imul(index + 1, 0x9e3779b1)) >>> 0;
	h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
	h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
	return (h ^ (h >>> 16)) >>> 0;
}

export function seedFromString(s: string): number {
	let h = 2166136261;
	for (let i = 0; i < s.length; i++) {
		h ^= s.charCodeAt(i);
		h = Math.imul(h, 16777619);
	}
	return h >>> 0;
}

export function luhnCheckDigit(partial: string): number {
	let sum = 0;
	let double = true;
	for (let i = partial.length - 1; i >= 0; i--) {
		let d = Number(partial[i]);
		if (double) {
			d *= 2;
			if (d > 9) d -= 9;
		}
		sum += d;
		double = !double;
	}
	return (10 - (sum % 10)) % 10;
}

export function isLuhnValid(num: string): boolean {
	const digits = num.replace(/\D/g, '');
	return (
		digits.length > 1 && luhnCheckDigit(digits.slice(0, -1)) === Number(digits[digits.length - 1])
	);
}
