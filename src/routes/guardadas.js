import { Router } from 'express';
import { pool } from '../config/db.js';

const router = Router();

// Si no ha iniciado sesion, se envia al login
function requiereLogin(req, res, next) {
    if (!req.session.usuario) return res.redirect('/login');
    next();
}

// Ver las recetas guardadas
router.get('/guardadas', requiereLogin, async (req, res) => {
    try {
        const [recetas] = await pool.query(
            `SELECT r.id, r.titulo, r.descripcion, r.foto, u.nombre AS autor,
                    c.id AS categoria_id, c.nombre AS categoria
            FROM guardadas g
            JOIN recetas r ON r.id = g.receta_id
            JOIN usuarios u ON u.id = r.usuario_id
            LEFT JOIN categorias c ON c.id = r.categoria_id
            WHERE g.usuario_id = ? AND r.estado = 'aprobada'
            ORDER BY g.guardado_en DESC`,
            [req.session.usuario.id]
        );
        res.render('guardadas', { title_guardadas: 'Guardadas', recetas });
    } catch (error) {
        console.error(error);
        res.status(500).send('Error al cargar las recetas guardadas');
    }
});

// Guardar una receta
router.post('/guardar/:id', requiereLogin, async (req, res) => {
    try {
        await pool.query(
            'INSERT IGNORE INTO guardadas (usuario_id, receta_id) VALUES (?, ?)',
            [req.session.usuario.id, req.params.id]
        );
        res.redirect('/detalle/' + req.params.id);
    } catch (error) {
        console.error(error);
        res.status(500).send('Error al guardar la receta');
    }
});

// Quitar una receta guardada
router.post('/quitar/:id', requiereLogin, async (req, res) => {
    try {
        await pool.query(
            'DELETE FROM guardadas WHERE usuario_id = ? AND receta_id = ?',
            [req.session.usuario.id, req.params.id]
        );
        res.redirect('/guardadas');
    } catch (error) {
        console.error(error);
        res.status(500).send('Error al quitar la receta guardada');
    }
});

export default router;