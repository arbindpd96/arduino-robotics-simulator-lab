import { BRAND } from '@/lib/site';

export default function Brand() {
  return (
    <>
      <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
        <rect width="32" height="32" rx="7" fill="#0b7a83" />
        <path d="M12 20v-7a4 4 0 0 1 8 0v7z" fill="#f2b705" />
        <path d="M13.500 20v5M18.500 20v5" stroke="#fff" strokeWidth="2" />
      </svg>
      <span>{BRAND}</span>
    </>
  );
}
