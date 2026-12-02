export function AttributionFooter() {
  return (
    <footer
      style={{
        marginTop: 28,
        paddingTop: 18,
        borderTop: '1px solid var(--border-hairline)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 14,
        fontSize: 12.5,
        color: 'var(--ink-secondary)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <a
          href="https://www.coingecko.com/en/api"
          target="_blank"
          rel="noreferrer"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 7,
            color: 'var(--ink-primary)',
            fontWeight: 500,
            textDecoration: 'none',
          }}
        >
          <img
            src="./coingecko-mark.svg"
            alt="CoinGecko"
            width={16}
            height={16}
            style={{ display: 'block' }}
          />
          <span>Data provided by CoinGecko</span>
        </a>
        <span style={{ color: 'var(--border-strong)' }}>·</span>
        <span>On-chain state via Solana Mainnet JSON-RPC</span>
      </div>

      <div style={{ color: 'var(--ink-muted)' }}>
        Derived metrics (HHI, Turnover Anomaly, Order-Flow Skew, Token Hygiene Score) computed by{' '}
        <strong style={{ fontWeight: 600, color: 'var(--ink-secondary)' }}>
          SolanaLedger Analytics Model
        </strong>
      </div>
    </footer>
  );
}
