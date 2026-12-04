import { Router } from 'express';
import fs from 'fs';
import { dirname, join, basename } from 'path';
import { fileURLToPath } from 'url';
import { pool } from '../config/db.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const carpetaFotos = join(__dirname, '..', 'public', 'uploads');

const router = Router();

// Solo deja pasar a la administradora
function requiereAdmin(req, res, next) {
    if (!req.session.usuario) return res.redirect('/login');
    if (req.session.usuario.rol !== 'admin') {
        return res.status(403).send('Acceso solo para administradores');
    }
    next();
}

// Panel: todas las recetas agrupadas por estado
router.get('/admin', requiereAdmin, async (req, res) => {
    try {
        const [todas] = await pool.query(
            `SELECT r.id, r.titulo, r.descripcion, r.estado, r.creado_en,
                    u.nombre AS autor,
                    c.id AS categoria_id, c.nombre AS categoria
            FROM recetas r
            JOIN usuarios u ON u.id = r.usuario_id
            LEFT JOIN categorias c ON c.id = r.categoria_id
            ORDER BY r.creado_en DESC`
        );

        const [categorias] = await pool.query(
            'SELECT id, nombre FROM categorias ORDER BY nombre'
        );

        const pendientes = todas.filter((r) => r.estado === 'pendiente');
        const aprobadas = todas.filter((r) => r.estado === 'aprobada');
        const rechazadas = todas.filter((r) => r.estado === 'rechazada');

        res.render('admin', { pendientes, aprobadas, rechazadas, categorias });
    } catch (error) {
        console.error(error);
        res.status(500).send('Error al cargar el panel');
    }
});

// Aprobar una receta
router.post('/admin/aprobar/:id', requiereAdmin, async (req, res) => {
    try {
        await pool.query(
            "UPDATE recetas SET estado = 'aprobada' WHERE id = ?",
            [req.params.id]
        );
        res.redirect('/admin');
    } catch (error) {
        console.error(error);
        res.status(500).send('Error al aprobar la receta');
    }
});

// Rechazar una receta
router.post('/admin/rechazar/:id', requiereAdmin, async (req, res) => {
    try {
        await pool.query(
            "UPDATE recetas SET estado = 'rechazada' WHERE id = ?",
            [req.params.id]
        );
        res.redirect('/admin');
    } catch (error) {
        console.error(error);
        res.status(500).send('Error al rechazar la receta');
    }
});

// Cambiar la categoría de una receta
router.post('/admin/categoria/:id', requiereAdmin, async (req, res) => {
    try {
        const { categoria_id } = req.body;
        let nuevaCategoria = null;

        // Si eligió una categoría, debe existir en la lista
        if (categoria_id) {
            const [existe] = await pool.query(
                'SELECT id FROM categorias WHERE id = ?',
                [categoria_id]
            );
            if (existe.length === 0) {
                return res.status(400).send('Categoría no válida');
            }
            nuevaCategoria = existe[0].id;
        }

        await pool.query(
            'UPDATE recetas SET categoria_id = ? WHERE id = ?',
            [nuevaCategoria, req.params.id]
        );
        res.redirect('/admin');
    } catch (error) {
        console.error(error);
        res.status(500).send('Error al cambiar la categoría');
    }
});

// Eliminar una receta (y su foto)
router.post('/admin/eliminar/:id', requiereAdmin, async (req, res) => {
    try {
        const [filas] = await pool.query(
            'SELECT foto FROM recetas WHERE id = ?',
            [req.params.id]
        );

        await pool.query('DELETE FROM recetas WHERE id = ?', [req.params.id]);

        // Borrar el archivo de la foto, si tenía
        const foto = filas[0]?.foto;
        if (foto && foto.startsWith('/uploads/')) {
            fs.unlink(join(carpetaFotos, basename(foto)), () => {});
        }

        res.redirect('/admin');
    } catch (error) {
        console.error(error);
        res.status(500).send('Error al eliminar la receta');
    }
});

export default router;