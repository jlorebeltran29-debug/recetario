import { Router } from 'express'
import bcrypt from 'bcrypt'
import { pool } from '../config/db.js'

const router = Router()

// Mostrar el formulario de registro
router.get('/registro', (req, res) => {
  res.render('registro', {
    title_registro: 'Registro de usuario',
    mensaje: null
  })
})

// Crear usuario con la contraseña encriptada
router.post('/registro', async (req, res) => {
  const { nombre, correo, password, password2 } = req.body

  const volver = (mensaje) =>
    res.render('registro', { title_registro: 'Registro de usuario', mensaje })

  try {
    if (password !== password2) return volver('Las contraseñas no coinciden')
    if (password.length < 6) return volver('La contraseña debe tener mínimo 6 caracteres')

    const [existe] = await pool.query('SELECT id FROM usuarios WHERE correo = ?', [correo])
    if (existe.length > 0) return volver('Ese correo ya está registrado')

    const hash = await bcrypt.hash(password, 10)
    await pool.query(
      'INSERT INTO usuarios (nombre, correo, clave) VALUES (?, ?, ?)',
      [nombre, correo, hash]
    )

    res.redirect('/login')
  } catch (error) {
    console.error(error)
    res.status(500).send('Error al registrar el usuario')
  }
})

// Formulario de registro de administrador (no aparece en el menú)
router.get('/registro-admin', (req, res) => {
  res.render('registro-admin', { mensaje: null })
})

// Crear administrador: exige el código secreto del .env
router.post('/registro-admin', async (req, res) => {
  const { nombre, correo, password, password2, codigo } = req.body

  const volver = (mensaje) => res.render('registro-admin', { mensaje })

  try {
    if (!process.env.ADMIN_CODE || codigo !== process.env.ADMIN_CODE) {
      return volver('Código de administrador incorrecto')
    }
    if (password !== password2) return volver('Las contraseñas no coinciden')
    if (password.length < 6) return volver('La contraseña debe tener mínimo 6 caracteres')

    const [existe] = await pool.query('SELECT id FROM usuarios WHERE correo = ?', [correo])
    if (existe.length > 0) return volver('Ese correo ya está registrado')

    const hash = await bcrypt.hash(password, 10)
    await pool.query(
      'INSERT INTO usuarios (nombre, correo, clave, rol) VALUES (?, ?, ?, ?)',
      [nombre, correo, hash, 'admin']
    )

    res.redirect('/login')
  } catch (error) {
    console.error(error)
    res.status(500).send('Error al registrar el administrador')
  }
})

export default router