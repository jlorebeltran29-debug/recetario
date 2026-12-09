import { Router } from 'express';
import multer from 'multer';
import crypto from 'crypto';
import fs from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { pool } from '../config/db.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const router = Router();

// Carpeta donde se guardan las fotos
const carpetaFotos = join(__dirname, '..', 'public', 'uploads');
fs.mkdirSync(carpetaFotos, { recursive: true });

const tiposPermitidos = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp'
};

const upload = multer({
    storage: multer.diskStorage({
        destination: carpetaFotos,
        filename: (req, file, cb) => {
            const nombre = crypto.randomBytes(12).toString('hex') + tiposPermitidos[file.mimetype];
            cb(null, nombre);
        }
    }),
    limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
    fileFilter: (req, file, cb) => {
        if (!tiposPermitidos[file.mimetype]) {
            return cb(new Error('Solo se permiten fotos JPG, PNG o WEBP'));
        }
        cb(null, true);
    }
});

function requiereLogin(req, res, next) {
    if (!req.session.usuario) return res.redirect('/login');
    next();
}

// Lista de categorías para el desplegable
async function cargarCategorias() {
    const [categorias] = await pool.query('SELECT id, nombre FROM categorias ORDER BY nombre');
    return categorias;
}

// Formulario para subir una receta
router.get('/subir', requiereLogin, async (req, res) => {
    try {
        const categorias = await cargarCategorias();
        res.render('subir', { mensaje: null, exito: false, categorias });
    } catch (error) {
        console.error(error);
        res.status(500).send('Error al cargar el formulario');
    }
});

// Guardar la receta nueva
router.post('/subir', requiereLogin, (req, res) => {
    upload.single('foto')(req, res, async (err) => {
        let categorias = [];
        try {
            categorias = await cargarCategorias();
        } catch (error) {
            console.error(error);
            return res.status(500).send('Error al subir la receta');
        }

        // Si algo falla, se borra la foto que ya se alcanzó a guardar
        const borrarFoto = () => {
            if (req.file) fs.unlink(req.file.path, () => {});
        };

        if (err) {
            const mensaje = err.code === 'LIMIT_FILE_SIZE'
                ? 'La foto no puede pesar más de 5 MB'
                : err.message;
            return res.render('subir', { mensaje, exito: false, categorias });
        }

        const { titulo, descripcion, ingredientes, pasos, categoria_id } = req.body;

        // La categoría debe existir en la lista
        const categoriaValida = categorias.find((c) => String(c.id) === String(categoria_id));
        if (!categoriaValida) {
            borrarFoto();
            return res.render('subir', {
                mensaje: 'Elige una categoría de la lista',
                exito: false,
                categorias
            });
        }

        const foto = req.file ? '/uploads/' + req.file.filename : null;
        const esAdmin = req.session.usuario.rol === 'admin';
        const estado = esAdmin ? 'aprobada' : 'pendiente';

        try {
            const [resultado] = await pool.query(
                `INSERT INTO recetas
                    (titulo, descripcion, ingredientes, pasos, foto, usuario_id, estado, categoria_id)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [titulo, descripcion, ingredientes, pasos, foto, req.session.usuario.id, estado, categoriaValida.id]
            );

            if (esAdmin) {
                return res.redirect('/detalle/' + resultado.insertId);
            }

            res.render('subir', {
                mensaje: 'Tu receta fue enviada. Se publicará cuando la administradora la apruebe.',
                exito: true,
                categorias
            });
        } catch (error) {
            console.error(error);
            borrarFoto();
            res.status(500).send('Error al subir la receta');
        }
    });
});

export default router;