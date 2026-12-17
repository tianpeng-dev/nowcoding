export function Mark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 32 32" fill="none">
      <path
        d="M3 19v-6m6.5 12V7M16 28V4m6.5 18V10m6.5 8v-4"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  );
}
export function Arrow({ external = false }: { external?: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="ico">
      <path d={external ? 'M4 16 16 4M5 4H16V15' : 'M3 10h14m-6-6 6 6-6 6'} />
    </svg>
  );
}
