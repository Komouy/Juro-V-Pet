# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: juro-core-smoke.spec.ts >> Juro Living Core 3D & UI Smoke Guardrails >> Toko Pangsit memakai stage persisten, Warung Bahan tidak redirect, dan Buku Resep bisa digeser ke Stok
- Location: tests\e2e\juro-core-smoke.spec.ts:44:3

# Error details

```
Test timeout of 60000ms exceeded.
```

# Page snapshot

```yaml
- generic [ref=f1e4]:
  - generic:
    - generic:
      - generic:
        - 'button "Pesanan Dimas: Pangsit Goreng Renyah" [ref=f1e9] [cursor=pointer]'
        - 'button "Pesanan Nadia: Pangsit Kuah Bawang" [ref=f1e36] [cursor=pointer]'
        - 'button "Pesanan Pak Bima: Pangsit Ayam Klasik" [ref=f1e63] [cursor=pointer]'
      - generic:
        - button "Lihat detail status Juro" [ref=f1e90] [cursor=pointer]:
          - 'generic "Kenyang: 80%" [ref=f1e110]'
          - 'generic "Energi: 70%" [ref=f1e125]'
          - 'generic "Bersih: 85%" [ref=f1e133]'
          - 'generic "Sayang: 50%" [ref=f1e142]'
        - generic [ref=f1e151]: "50"
      - button "Buka menu samping" [ref=f1e158] [cursor=pointer]
```