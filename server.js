const express = require("express");
const sqlite3 = require("sqlite3").verbose();

const app = express();

// DB
const db = new sqlite3.Database("datos.db");

// crear tabla
db.run(`
CREATE TABLE IF NOT EXISTS registros (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tipo TEXT,
    valor REAL,
    fecha DATETIME DEFAULT CURRENT_TIMESTAMP
)
`);

let ultimoNivel = 0;

// ------------------- RECEPCION ESP -------------------

app.get("/gasoil", (req, res) => {

    let litros = parseFloat(req.query.litros);

    if (!isNaN(litros)) {

        console.log("Gasoil:", litros);

        // guardar medición
        db.run("INSERT INTO registros (tipo, valor) VALUES (?, ?)",
            ["gasoil", litros]
        );

        // detectar carga
        if (litros > ultimoNivel + 200) {
            console.log("⛽ CARGA DETECTADA");

            db.run("INSERT INTO registros (tipo, valor) VALUES (?, ?)",
                ["carga", litros]
            );
        }

        // detectar alarma bajo nivel
        if (litros < 3000) {
            console.log("⚠️ GASOIL BAJO");

            db.run("INSERT INTO registros (tipo, valor) VALUES (?, ?)",
                ["alarma_bajo", litros]
            );
        }

        ultimoNivel = litros;
    }

    res.send("OK");
});

// ------------------- SCADA PRINCIPAL -------------------

app.get("/", (req, res) => {

    db.get("SELECT valor FROM registros WHERE tipo='gasoil' ORDER BY id DESC LIMIT 1",
    (err, row) => {

        let nivel = row ? row.valor : 0;

        res.send(`
        <html>
        <head>
            <meta http-equiv="refresh" content="5">
            <style>
                body {
                    background: #0f172a;
                    color: white;
                    font-family: Arial;
                    text-align: center;
                }

                .card {
                    background: #1e293b;
                    padding: 30px;
                    border-radius: 15px;
                    margin: 20px;
                    display: inline-block;
                }

                .value {
                    font-size: 3em;
                }

                button {
                    padding: 15px;
                    font-size: 1em;
                    border-radius: 10px;
                    border: none;
                    background: #38bdf8;
                    cursor: pointer;
                }
            </style>
        </head>

        <body>

            <h1>🧪 SCADA Planta</h1>

            <div class="card">
                ⛽ Gasoil
                <div class="value">${nivel.toFixed(0)} L</div>
            </div>

            <br><br>

            <a href="/grafico"><button>📊 Ver gráfico</button></a>
            <a href="/eventos"><button>📋 Ver eventos</button></a>

        </body>
        </html>
        `);
    });
});

// ------------------- GRAFICO -------------------

app.get("/grafico", (req, res) => {

    db.all("SELECT * FROM registros WHERE tipo='gasoil' ORDER BY id DESC LIMIT 100",
    (err, rows) => {

        rows.reverse();

        res.send(`
        <html>
        <head>
            <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>

            <style>
                body {
                    background: #0f172a;
                    color: white;
                    text-align: center;
                    font-family: Arial;
                }

                canvas {
                    background: #1e293b;
                    border-radius: 10px;
                    padding: 10px;
                }

                button {
                    margin-top: 20px;
                    padding: 10px;
                    border-radius: 10px;
                    border: none;
                    background: #38bdf8;
                    cursor: pointer;
                }
            </style>
        </head>

        <body>

            <h1>📊 Historial de Gasoil</h1>

            <canvas id="chart" width="800" height="400"></canvas>

            <br>
            <a href="/"><button>⬅ Volver</button></a>

            <script>

                const data = ${JSON.stringify(rows)};

                const labels = data.map(d => d.fecha);
                const valores = data.map(d => d.valor);

                const ctx = document.getElementById('chart').getContext('2d');

                new Chart(ctx, {
                    type: 'line',
                    data: {
                        labels: labels,
                        datasets: [{
                            label: 'Litros',
                            data: valores,
                            borderColor: '#38bdf8',
                            fill: false,
                            tension: 0.2
                        }]
                    }
                });

            </script>

        </body>
        </html>
        `);
    });
});

// ------------------- EVENTOS -------------------

app.get("/eventos", (req, res) => {

    db.all("SELECT * FROM registros WHERE tipo!='gasoil' ORDER BY id DESC LIMIT 50",
    (err, rows) => {

        let lista = rows.map(r => `
            <tr>
                <td>${r.tipo}</td>
                <td>${r.valor}</td>
                <td>${r.fecha}</td>
            </tr>
        `).join("");

        res.send(`
        <html>
        <head>
            <style>
                body {
                    background: #0f172a;
                    color: white;
                    font-family: Arial;
                    text-align: center;
                }

                table {
                    margin: auto;
                    border-collapse: collapse;
                }

                td, th {
                    border: 1px solid #38bdf8;
                    padding: 10px;
                }

                button {
                    margin-top: 20px;
                    padding: 10px;
                    border-radius: 10px;
                    border: none;
                    background: #38bdf8;
                    cursor: pointer;
                }
            </style>
        </head>

        <body>

            <h1>📋 Eventos</h1>

            <table>
                <tr>
                    <th>Tipo</th>
                    <th>Valor</th>
                    <th>Fecha</th>
                </tr>
                ${lista}
            </table>

            <br>
            <a href="/"><button>⬅ Volver</button></a>

        </body>
        </html>
        `);
    });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log("Servidor corriendo en puerto", PORT);
});