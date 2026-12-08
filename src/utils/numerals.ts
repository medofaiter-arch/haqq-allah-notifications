import { NumeralSystemMode } from '../types';

const ARABIC_INDIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'] as const;

export function toArabicDigits(input: string | number): string {
  const str = String(input);
  return str.replace(/[0-9]/g, (d) => ARABIC_INDIC_DIGITS[d.charCodeAt(0) - 48]);
}

export function toEnglishDigits(input: string | number): string {
  return String(input)
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

export function formatNumeral(
  input: string | number,
  mode: NumeralSystemMode = 'arabic'
): string {
  return mode === 'english' ? toEnglishDigits(input) : toArabicDigits(input);
}
