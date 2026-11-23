<<<<<<< HEAD
// Compatibilidade para quem usava "node public/scripts/server.js".
require('../../server');
=======
const express = require("express")
const mysql = require("mysql2/promise")
require("dotenv").config()

const app = express();

app.use(express.json())
app.use(express.static("public"))

const db = mysql.createPool({
    host:process.env.DB_HOST,
    user:process.env.DB_USER,
    password:process.env.DB_PASSWORD,
    database:process.env.DB_NAME
})

app.get("/api/equipamentos",async(req,res) =>{
    try{
        const[equipamentos] = await db.query(
            "SELECT * FROM equipamentos ORDER BY id_equipamento DESC"
        )
        res.json(equipamentos)
    } catch(erro){
        console.error(erro)
        res.status(500).json({erro:"Erro ao buscar equipamentos"})
    }
})

/*app.post("/api/equipamentos",async(req,res) =>{
    try{
        const[resultado] = await db.query(
            "INSERT INTO equipamentos () values(?,?,?),
            [,,,]"
        )
            res.status(201).json({
                id:resultado.insertId,
                ,
                ,
            })
    }catch(erro){
        console.error(erro)
        res.status(500).json({erro:Erro ao cadastrar produto})
    }
})*/

app.listen(3000, () => {
    console.log("Servidor rodando em http://localhost:3000")
})
>>>>>>> 08de1857720885df90f6176afb3680454fa6c532
