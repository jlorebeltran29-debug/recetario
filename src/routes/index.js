import { Router } from 'express'
import bcrypt from 'bcrypt'
import { pool } from '../config/db.js'

const router = Router()

// Categorías que tienen recetas publicadas, con su cantidad
async function cargarCategoriasConRecetas() {
  const [categorias] = await pool.query(
    `SELECT c.id, c.nombre, COUNT(r.id) AS total
     FROM categorias c
     LEFT JOIN recetas r ON r.categoria_id = c.id AND r.estado = 'aprobada'
     GROUP BY c.id, c.nombre
     ORDER BY c.nombre`
  )
  return categorias.filter((c) => Number(c.total) > 0)
}

router.get('/', (req, res) => res.redirect('/index'))

// Inicio: las recetas aprobadas más recientes y las categorías
router.get('/index', async (req, res) => {
  try {
    const [recetas] = await pool.query(
      `SELECT r.id, r.titulo, r.descripcion, r.foto, u.nombre AS autor,
              c.id AS categoria_id, c.nombre AS categoria
       FROM recetas r
       JOIN usuarios u ON u.id = r.usuario_id
       LEFT JOIN categorias c ON c.id = r.categoria_id
       WHERE r.estado = 'aprobada'
       ORDER BY r.creado_en DESC
       LIMIT 6`
    )
    const categorias = await cargarCategoriasConRecetas()
    res.render('index', { title_index: 'Index', recetas, categorias })
  } catch (error) {
    console.error(error)
    res.status(500).send('Error al cargar el inicio')
  }
})

// Listado de recetas aprobadas, con filtro opcional por categoría
router.get('/recetas', async (req, res) => {
  try {
    const categoriaId = Number.parseInt(req.query.categoria, 10) || null

    const categorias = await cargarCategoriasConRecetas()

    const parametros = []
    let filtro = ''
    if (categoriaId) {
      filtro = 'AND r.categoria_id = ?'
      parametros.push(categoriaId)
    }

    const [recetas] = await pool.query(
      `SELECT r.id, r.titulo, r.descripcion, r.foto, u.nombre AS autor,
              c.id AS categoria_id, c.nombre AS categoria
       FROM recetas r
       JOIN usuarios u ON u.id = r.usuario_id
       LEFT JOIN categorias c ON c.id = r.categoria_id
       WHERE r.estado = 'aprobada' ${filtro}
       ORDER BY r.creado_en DESC`,
      parametros
    )

    const categoriaActual = categorias.find((c) => c.id === categoriaId) || null

    res.render('recetas', {
      title_recetas: 'Recetas',
      recetas,
      categorias,
      categoriaActual
    })
  } catch (error) {
    console.error(error)
    res.status(500).send('Error al cargar las recetas')
  }
})

// Detalle de una receta
router.get('/detalle/:id', async (req, res) => {
  try {
    const [filas] = await pool.query(
      `SELECT r.*, u.nombre AS autor, c.nombre AS categoria
       FROM recetas r
       JOIN usuarios u ON u.id = r.usuario_id
       LEFT JOIN categorias c ON c.id = r.categoria_id
       WHERE r.id = ?`,
      [req.params.id]
    )

    if (filas.length === 0) {
      return res.status(404).send('Receta no encontrada')
    }

    const receta = filas[0]
    const u = req.session.usuario
    const puedeVer =
      receta.estado === 'aprobada' ||
      (u && (u.rol === 'admin' || u.id === receta.usuario_id))

    if (!puedeVer) {
      return res.status(404).send('Receta no encontrada')
    }

    let guardada = false
    if (u) {
      const [g] = await pool.query(
        'SELECT 1 FROM guardadas WHERE usuario_id = ? AND receta_id = ?',
        [u.id, req.params.id]
      )
      guardada = g.length > 0
    }

    res.render('detalle', { title_detalle: receta.titulo, receta, guardada })
  } catch (error) {
    console.error(error)
    res.status(500).send('Error al cargar la receta')
  }
})

// Formulario de login
router.get('/login', (req, res) => res.render('login', {
  etiqueta: 'Vista inicio sesion',
  mensaje: null
}))

// Procesar el login con la contraseña encriptada
router.post('/login', async (req, res) => {
  const { correo, password } = req.body

  try {
    const [filas] = await pool.query('SELECT * FROM usuarios WHERE correo = ?', [correo])
    const usuario = filas[0]
    const correcto = usuario && await bcrypt.compare(password, usuario.clave)

    if (!correcto) {
      return res.render('login', {
        etiqueta: 'Vista inicio sesion',
        mensaje: 'Correo o contraseña incorrectos'
      })
    }

    req.session.usuario = { id: usuario.id, nombre: usuario.nombre, rol: usuario.rol }
    res.redirect('/index')
  } catch (error) {
    console.error(error)
    res.status(500).send('Error al iniciar sesión')
  }
})

// Cerrar sesión
router.get('/logout', (req, res) => {
  req.session.destroy(() => res.redirect('/index'))
})

export default router