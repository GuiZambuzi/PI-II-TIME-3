/*
 * Arquivo: server.ts
 * Descrição: Ponto de entrada da API (Express, porta 3000). Configura o CORS,
 * a leitura de JSON e a sessão com cookie, monta as rotas do sistema e conecta
 * ao Oracle antes de iniciar o servidor.
 *
 * Arquivo compartilhado pela equipe. Autoria de cada trecho (conforme o
 * histórico de commits do GitHub):
 * - Diego Prandi Silva: configuração inicial do servidor (express, express.json,
 *   porta, rotas de teste, app.listen) e montagem da rota de detalhes da demanda;
 * - Rafael França Cardoso: montagem da rota de listagem de demandas;
 * - Guilherme Henrique Lopes Zambuzi: montagem das rotas de cadastro de demandas
 *   e do quadro Kanban (/demandas/kanban);
 * - João Pedro Barbosa da Silva: montagem da rota do dashboard;
 * - João Victor Grisolia Luis: CORS, sessão (express-session), exigirLogin nas
 *   rotas de /demandas, rotas de usuários/autenticação e conexão com o Oracle
 *   (conectarBanco).
 */

import express from 'express';
import session from 'express-session';
import cors from 'cors';
import demandasRouter from './routes/listagemDemanda';
import kanbanRouter from './routes/kanban';
import usuariosRouter from './routes/usuarios';
import cadastroDemandaRouter from './routes/cadastroDemanda';
import detalhesDemandasRouter from './routes/detalhesDemandas';
import dashboardRouter from './routes/dashboard';
import { initPool, getConn, closePool } from './database/db';
import { exigirLogin } from './middleware/exigirLogin';

const app = express();
const PORT = 3000;

/*
 * CORS: o frontend roda no Vite (porta 5173) e a API na porta 3000, ou seja,
 * em origens diferentes. Sem o CORS o navegador bloqueia as respostas da API.
 * - origin: apenas o endereço do frontend pode chamar a API pelo navegador;
 * - credentials: true permite o envio e o recebimento do cookie da sessão
 *   (demandly.sid). Funciona junto com o credentials: "include" do fetch.
 * Com credentials: true a origem precisa ser explícita (não pode ser "*").
 */
app.use(cors({
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true,
}));

app.use(express.json());

app.use(session({
    name: 'demandly.sid',
    secret: process.env.SESSION_SECRET ?? 'segredo-local-de-desenvolvimento-demandly-pi2',
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true, // o JavaScript da página não consegue ler o cookie
        sameSite: 'lax',
        secure: false, // ambiente local em HTTP; com HTTPS usar true
        maxAge: 30 * 60 * 1000, // 30 minutos
    },
}));

// Rota de teste
app.get('/teste', (req, res) => {
    res.json({
        mensagem: 'opann',
    });
});

// Rota inicial
app.get('/', (req, res) => {
    res.send('Servidor funfando!');
});

// Rota do dashboard (resumo das demandas)
app.use('/dashboard', dashboardRouter);

// Rotas do quadro de demandas (Kanban): GET /demandas/kanban e PATCH /demandas/kanban/:id/status
// Precisa vir ANTES de /demandas, senão "kanban" seria lido como o :id de uma demanda
app.use('/demandas/kanban', exigirLogin, kanbanRouter);

// Rota de listagem de demandas (tabela)
// exigirLogin (João Victor Grisolia Luis): sem login, as rotas de /demandas respondem 401
app.use('/demandas', exigirLogin, demandasRouter);


// Rotas de usuários e autenticação (POST /login, GET /sessao, POST /logout, GET /usuarios)
app.use('/', usuariosRouter);

// Rota de detalhes de demandas (detalhes e comentários; também exigem login)
app.use('/demandas', exigirLogin, detalhesDemandasRouter);

// Rota de Cadastro de demandas
app.use('/', cadastroDemandaRouter);

/*
 * Inicialização do banco (Oracle) - João Victor Grisolia Luis
 * Cria o pool de conexões uma única vez, ao subir o servidor; depois, as rotas
 * só pegam conexões prontas com getConn() (database/db.ts).
 * Se a conexão falhar (Oracle desligado ou backend/.env ausente/errado), o erro
 * aparece no terminal e o servidor sobe mesmo assim, para que as rotas que ainda
 * usam dados em memória continuem funcionando. Nesse caso, as rotas que usam
 * getConn() vão falhar até o banco ser configurado e o servidor reiniciado.
 */
async function conectarBanco(): Promise<void> {
    try {
        await initPool();

        // o oracledb cria o pool sem conectar de imediato, então pegamos uma
        // conexão de teste para confirmar que o banco realmente responde
        const conn = await getConn();
        await conn.close();

        console.log('Conexão com o Oracle estabelecida.');
    } catch (erro) {
        console.error('Não foi possível conectar ao Oracle:', erro instanceof Error ? erro.message : erro);
        console.error('Confira o arquivo backend/.env. O servidor vai subir mesmo assim, sem o banco.');

        // fecha o pool para ele parar de tentar conectar em segundo plano
        await closePool();
    }
}

conectarBanco().finally(() => {
    app.listen(PORT, () => {
        console.log(`Servidor BACKEND rodando em http://localhost:${PORT}`);
    });
});
