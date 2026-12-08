import { z } from "zod";

/**
 * The password rule for staff, resellers and company admins. It matches the API's
 * Password::defaults(): 8 to 128 characters, at least one letter and one number.
 * The API also refuses passwords found in known data leaks; only the API can check that.
 * Client portal passwords do not use this rule.
 */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

const LETTER = /\p{L}/u;
const NUMBER = /\p{N}/u;

export type PasswordRequirement = "length" | "letter" | "number";

export const PASSWORD_REQUIREMENTS: readonly PasswordRequirement[] = ["length", "letter", "number"];

export const PASSWORD_ERRORS = {
    required: "password_policy.errors.required",
    min: "password_policy.errors.min",
    max: "password_policy.errors.max",
    letter: "password_policy.errors.letter",
    number: "password_policy.errors.number",
} as const;

export function meetsRequirement(password: string, requirement: PasswordRequirement): boolean {
    switch (requirement) {
        case "length":
            return password.length >= PASSWORD_MIN_LENGTH && password.length <= PASSWORD_MAX_LENGTH;
        case "letter":
            return LETTER.test(password);
        case "number":
            return NUMBER.test(password);
    }
}

/** The first rule the password breaks, as a translation key; null when it meets them all. */
export function passwordError(password: string): string | null {
    if (password.length < PASSWORD_MIN_LENGTH) return PASSWORD_ERRORS.min;
    if (password.length > PASSWORD_MAX_LENGTH) return PASSWORD_ERRORS.max;
    if (!LETTER.test(password)) return PASSWORD_ERRORS.letter;
    if (!NUMBER.test(password)) return PASSWORD_ERRORS.number;
    return null;
}

/** A required password that meets the rule. */
export function strongPassword() {
    return z
        .string({ required_error: PASSWORD_ERRORS.required, invalid_type_error: PASSWORD_ERRORS.required })
        .min(1, { message: PASSWORD_ERRORS.required })
        .superRefine((value, ctx) => {
            const error = value.length > 0 ? passwordError(value) : null;
            if (error) ctx.addIssue({ code: z.ZodIssueCode.custom, message: error });
        });
}

/** A password that may be left empty (an edit form keeps the old one); when set, it meets the rule. */
export function optionalStrongPassword() {
    return z
        .string()
        .nullable()
        .optional()
        .superRefine((value, ctx) => {
            const error = value ? passwordError(value) : null;
            if (error) ctx.addIssue({ code: z.ZodIssueCode.custom, message: error });
        });
}

/**
 * Inside a superRefine: adds the rule's error on `path` when `password` is set and breaks it.
 * For forms where the password is optional (edit) or required only in one mode.
 */
export function refineStrongPassword(
    password: string | null | undefined,
    ctx: z.RefinementCtx,
    path: (string | number)[],
): void {
    if (!password) return;
    const error = passwordError(password);
    if (error) ctx.addIssue({ code: z.ZodIssueCode.custom, message: error, path });
}

/** 0: breaks the rule, 1: fair, 2: good, 3: strong, 4: very strong. */
export type PasswordStrength = 0 | 1 | 2 | 3 | 4;

export const PASSWORD_STRENGTH_LABELS: Record<PasswordStrength, string> = {
    0: "password_policy.strength.too_weak",
    1: "password_policy.strength.fair",
    2: "password_policy.strength.good",
    3: "password_policy.strength.strong",
    4: "password_policy.strength.very_strong",
};

/**
 * A rough score for the meter. Meeting the rule gives "fair"; length, mixed case and
 * symbols add to it. A password made of one repeated character or a plain run
 * (12345678, abcdefgh) stays at "fair" at most.
 */
export function passwordStrength(password: string): PasswordStrength {
    if (passwordError(password)) return 0;

    let score = 1;
    if (password.length >= 12) score += 1;
    if (/\p{Ll}/u.test(password) && /\p{Lu}/u.test(password)) score += 1;
    if (/[^\p{L}\p{N}]/u.test(password) || password.length >= 16) score += 1;

    if (isPredictable(password)) score = Math.min(score, 1);

    return Math.min(score, 4) as PasswordStrength;
}

function isPredictable(password: string): boolean {
    const lower = password.toLowerCase();
    if (new Set(lower).size <= 3) return true;

    let runs = 0;
    for (let index = 1; index < lower.length; index += 1) {
        const step = lower.charCodeAt(index) - lower.charCodeAt(index - 1);
        if (step === 1 || step === -1 || step === 0) runs += 1;
    }
    // Mostly runs or repeats, e.g. abcdefgh12345678XY or aaaa1111.
    return runs >= (lower.length - 1) * 0.75;
}

// No look-alikes (0/O, 1/l/I) so a password read out or typed from a screen is not mistyped.
const GENERATED_LOWER = "abcdefghijkmnpqrstuvwxyz";
const GENERATED_UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const GENERATED_DIGITS = "23456789";
const GENERATED_SYMBOLS = "!@#$%*-_+?";
const GENERATED_ALL = GENERATED_LOWER + GENERATED_UPPER + GENERATED_DIGITS + GENERATED_SYMBOLS;

function randomIndex(max: number): number {
    // Rejection sampling: every index is equally likely.
    const limit = Math.floor(0x100000000 / max) * max;
    const buffer = new Uint32Array(1);
    do {
        crypto.getRandomValues(buffer);
    } while (buffer[0] >= limit);
    return buffer[0] % max;
}

const pick = (characters: string) => characters[randomIndex(characters.length)];

/**
 * A random password that meets the rule and scores "very strong": 16 characters with
 * lower and upper case letters, digits and a symbol, from the browser's secure random source.
 */
export function generatePassword(length = 16): string {
    const size = Math.min(Math.max(length, 12), PASSWORD_MAX_LENGTH);
    for (;;) {
        const characters = [pick(GENERATED_LOWER), pick(GENERATED_UPPER), pick(GENERATED_DIGITS), pick(GENERATED_SYMBOLS)];
        while (characters.length < size) characters.push(pick(GENERATED_ALL));
        for (let index = characters.length - 1; index > 0; index -= 1) {
            const swap = randomIndex(index + 1);
            [characters[index], characters[swap]] = [characters[swap], characters[index]];
        }
        const password = characters.join("");
        if (passwordStrength(password) === 4) return password;
    }
}

// Simple passwords: consonant + vowel syllables, easy to read out over the phone.
const SIMPLE_CONSONANTS = "bcdfghjkmnprstvwz";
const SIMPLE_VOWELS = "aeiou";

/**
 * A random password that is easy to read and type, such as "Tavimo4827": three letter
 * syllables starting with a capital, then four digits. It has a small letter, a capital
 * letter and a number and meets the rule (10 characters), but scores lower than
 * generatePassword(); for a first password the user changes later.
 */
export function generateSimplePassword(): string {
    for (;;) {
        let letters = "";
        for (let syllable = 0; syllable < 3; syllable += 1) {
            letters += pick(SIMPLE_CONSONANTS) + pick(SIMPLE_VOWELS);
        }
        let digits = "";
        for (let digit = 0; digit < 4; digit += 1) {
            digits += pick(GENERATED_DIGITS);
        }
        const password = letters.charAt(0).toUpperCase() + letters.slice(1) + digits;
        // Skip the rare draw the meter calls predictable (e.g. 2345 after few distinct letters).
        if (passwordStrength(password) >= 1) return password;
    }
}

