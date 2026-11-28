import styles from './LoadingScreen.module.css'

export function LoadingScreen() {
  return (
    <div className={styles.root}>
      <svg
        className={styles.logo}
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 48 32"
        fill="none"
        aria-label="NeuroLab loading"
      >
        <path
          d="M2 16 L8 16 L11 6 L14 26 L17 11 L20 21 L23 16 L46 16"
          stroke="#7656D8"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="23" cy="16" r="4" fill="#28204D" stroke="#119D91" strokeWidth="2" />
      </svg>
      <span className={styles.label}>Loading NeuroLab…</span>
    </div>
  )
}
