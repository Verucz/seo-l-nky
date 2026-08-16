# Redakční stůl — SEO asistent

Lokální spuštění:

```
npm install
npm run dev
```

## Nasazení na Vercel

**Nejjednodušší cesta (přes GitHub):**
1. Rozbal tento zip a nahraj obsah jako nový repozitář na GitHub.
2. Na vercel.com klikni na "Add New… → Project" a vyber ten repozitář.
3. Vercel sám pozná, že jde o Vite projekt (Build command: `npm run build`, Output directory: `dist`). Nic neměň, jen klikni Deploy.

**Přes Vercel CLI (bez GitHubu):**
```
npm install -g vercel
cd redakcni-stul
vercel
```
a postupuj podle instrukcí v terminálu.
