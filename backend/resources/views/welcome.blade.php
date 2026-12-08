<!DOCTYPE html>
<html lang="id">
    <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>Animora Backend | Laravel REST API</title>
        <style>
            * { box-sizing: border-box; }
            body {
                margin: 0;
                font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
                background: #ffffff;
                color: #111111;
                line-height: 1.6;
            }
            .container {
                max-width: 920px;
                margin: 0 auto;
                padding: 48px 24px;
            }
            .card {
                border: 1px solid #e5e5e5;
                border-radius: 16px;
                padding: 24px;
                margin-top: 20px;
            }
            .surface {
                background: #eaecef;
                border-radius: 16px;
                padding: 24px;
            }
            h1 { font-size: 24px; margin: 0 0 8px; }
            h2 { font-size: 16px; margin: 0 0 12px; }
            p { margin: 0; color: #595959; font-size: 14px; }
            code {
                background: #f5f5f5;
                padding: 2px 8px;
                border-radius: 6px;
                font-size: 13px;
                color: #111111;
            }
            ul {
                margin: 0;
                padding-left: 18px;
                font-size: 13px;
                color: #595959;
            }
            li + li { margin-top: 8px; }
            .btn {
                display: inline-block;
                margin-top: 16px;
                padding: 10px 20px;
                border-radius: 9999px;
                background: #111111;
                color: #ffffff;
                text-decoration: none;
                font-size: 13px;
                font-weight: 600;
            }
        </style>
    </head>
    <body>
        <main class="container">
            <section class="surface">
                <h1>Animora Backend (Laravel REST API)</h1>
                <p>
                    Server backend dan REST API untuk platform Animora. Antarmuka React.js berjalan terpisah di folder <code>frontend/</code>.
                </p>
                <a href="http://localhost:5173" class="btn">Buka Frontend React (localhost:5173)</a>
            </section>

            <section class="card">
                <h2>Daftar Endpoint REST API (routes/api.php)</h2>
                <ul>
                    <li><code>GET /api/health</code> Status kesiapan server backend</li>
                    <li><code>GET /api/products</code> Daftar produk (mendukung query <code>search</code>, <code>category</code>, <code>pet_type</code>, <code>seller_type</code>, <code>max_price</code>)</li>
                    <li><code>GET /api/products/{slug}</code> Detail produk beserta label dokter untuk kategori obat</li>
                    <li><code>GET /api/experts</code> Daftar ahli pakar hewan peliharaan</li>
                    <li><code>POST /api/ai-scan</code> Endpoint awal analisis foto penyakit hewan</li>
                    <li><code>POST /api/articles/{slug}/comments</code> Tambah komentar diskusi pada artikel edukasi</li>
                    <li><code>POST /api/login</code> Login untuk User, Penjual, Penjual Obat, dan Ahli Pakar</li>
                    <li><code>POST /api/register</code> Pendaftaran bertahap untuk User, Penjual, Penjual Obat, dan Ahli Pakar (tanpa Admin)</li>
                    <li><code>POST /api/admin/login</code> Endpoint login terpisah khusus Administrator</li>
                </ul>
            </section>
        </main>
    </body>
</html>
