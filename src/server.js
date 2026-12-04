import 'dotenv/config'
import express from 'express'
import session from 'express-session'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

import indexRoutes from './routes/index.js'
import authRoutes from './routes/auth.js'
import guardadasRoutes from './routes/guardadas.js'
import recetasRoutes from './routes/recetas.js'
import adminRoutes from './routes/admin.js'

const app = express()

// Ruta absoluta
const __dirname = dirname(fileURLToPath(import.meta.url))

// Sin clave de sesión no se arranca
if (!process.env.SESSION_SECRET) {
  console.error('Falta SESSION_SECRET en el archivo .env')
  process.exit(1)
}

app.set('views', join(__dirname, 'views'))
app.set('view engine', 'ejs')

// Middleware para leer datos de formularios
app.use(express.urlencoded({ extended: false }))
app.use(express.json())

// Sesiones
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 1000 * 60 * 60 * 2 } // 2 horas
}))

// El usuario queda disponible en todas las vistas
app.use((req, res, next) => {
  res.locals.usuario = req.session.usuario || null
  next()
})

// Carpeta pública para archivos estáticos (css, img, fotos)
app.use(express.static(join(__dirname, 'public')))

// Rutas de la aplicación
app.use(indexRoutes)
app.use(authRoutes)
app.use(guardadasRoutes)
app.use(recetasRoutes)
app.use(adminRoutes)

// Dirección que no existe
app.use((req, res) => {
  res.status(404).render('404')
})

// Cualquier error inesperado
app.use((error, req, res, next) => {
  console.error(error)
  res.status(500).send('Ocurrió un error inesperado')
})

const PUERTO = process.env.PORT || 5000

app.listen(PUERTO, () => {
  console.log(`Servidor corriendo en http://localhost:${PUERTO}`)
})