const bcrypt = require('bcryptjs');
const { query } = require('../database/config');

const authController = {
    // Mostrar formulario de registro
    showRegister: (req, res) => {
        res.render('register', { 
            title: 'Registrarse',
            user: req.session.user || null
        });
    },
    
    register: async (req, res) => {
        try {
            const { nombre, email, password, confirm_password } = req.body;
            

            if (password !== confirm_password) {
                req.flash('error', 'Las contraseñas no coinciden');
                return res.redirect('/register');
            }
            
            if (password.length < 6) {
                req.flash('error', 'La contraseña debe tener al menos 6 caracteres');
                return res.redirect('/register');
            }
            

            const emailCheck = await query(
                'SELECT id FROM usuarios WHERE email = $1',
                [email]
            );
            
            if (emailCheck.rows.length > 0) {
                req.flash('error', 'El email ya está registrado');
                return res.redirect('/register');
            }
            

            const hashedPassword = await bcrypt.hash(password, 10);
            

            const result = await query(
                `INSERT INTO usuarios (nombre, email, password) 
                 VALUES ($1, $2, $3) RETURNING id, nombre, email`,
                [nombre, email, hashedPassword]
            );
            
            req.flash('success', 'Cuenta creada exitosamente. ¡Ahora puedes iniciar sesión!');
            res.redirect('/login');
            
        } catch (error) {
            console.error('Error en registro:', error);
            req.flash('error', 'Error al crear la cuenta');
            res.redirect('/register');
        }
    },
    

    showLogin: (req, res) => {
        res.render('login', { 
            title: 'Iniciar Sesión',
            user: req.session.user || null
        });
    },
    

    login: async (req, res) => {
        try {
            const { email, password } = req.body;
            

            const result = await query(
                'SELECT * FROM usuarios WHERE email = $1',
                [email]
            );
            
            if (result.rows.length === 0) {
                req.flash('error', 'Credenciales incorrectas');
                return res.redirect('/login');
            }
            
            const user = result.rows[0];
            

            const validPassword = await bcrypt.compare(password, user.password);
            if (!validPassword) {
                req.flash('error', 'Credenciales incorrectas');
                return res.redirect('/login');
            }
            

            req.session.user = {
                id: user.id,
                nombre: user.nombre,
                email: user.email
            };
            
            req.flash('success', `¡Bienvenido ${user.nombre}!`);
            res.redirect('/equipos');
            
        } catch (error) {
            console.error('Error en login:', error);
            req.flash('error', 'Error en el inicio de sesión');
            res.redirect('/login');
        }
    },
    

    logout: (req, res) => {
        req.session.destroy((err) => {
            if (err) {
                console.error('Error cerrando sesión:', err);
            }
            res.redirect('/');
        });
    }
};

module.exports = authController;