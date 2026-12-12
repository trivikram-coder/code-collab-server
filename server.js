const express=require("express")
const dotenv=require("dotenv")
const {Server}=require("socket.io")
const {createServer}=require("http")
const cors=require("cors")
const app=express();


app.set("trust proxy", 1);
const server=createServer(app)
const socketIo=require("./socket/socket")
const db=require("./util/db")
const authRoute=require("./routes/authRoute")
const runCodeRoute=require("./routes/runCodeRoute")
const aiRoute=require('./routes/aiRoute')
const swaggerUi=require("swagger-ui-express")
const swaggerFile=require("./swagger-output.json")
const io=new Server(server,{
    cors:{
        origin:"*"
    }
})
const { execSync } = require("child_process");

for (const cmd of ["java -version", "javac -version", "which java", "which javac"]) {
  try {
    console.log(cmd, "=>", execSync(cmd, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"]
    }));
  } catch (err) {
    console.log(cmd, "FAILED:", err.message);
  }
}
socketIo(io)
dotenv.config();
app.use(express.json())
app.use(cors())
app.use("/api-docs",swaggerUi.serve,swaggerUi.setup(swaggerFile))
app.use("/",runCodeRoute)
app.use("/auth",authRoute)
app.use("/ai",aiRoute)
app.get("/",(req,res)=>{
    res.send(`<h3 style=color:red>Code Collab Server running successfully 🚀🚀🚀</h3>`)
})
db()
const PORT=process.env.PORT 
server.listen(PORT,()=>{
    console.log(`Server running on PORT : ${PORT}`);
})