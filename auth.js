
const AuthService = {
    // Storage keys
    STORAGE_KEYS: {
        SESSION: 'crm_session',
        REMEMBER: 'crm_remember'
    },

    /**
     * Authenticate user with credentials
     * @param {string} username 
     * @param {string} password 
     * @param {boolean} remember 
     * @returns {object} { success: boolean, user?: object, error?: string }
     */
    async login(username, password, remember = false) {
        try {
            // Find matching user from API
            const user = await DataService.findUser(username, password);

            if (user) {
                // Create session
                const session = {
                    userId: user.username,
                    name: user.name,
                    role: user.role,
                    loginTime: new Date().toISOString(),
                    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() // 24 hours
                };

                // Store session
                localStorage.setItem(this.STORAGE_KEYS.SESSION, JSON.stringify(session));

                // Store remember preference
                if (remember) {
                    localStorage.setItem(this.STORAGE_KEYS.REMEMBER, username);
                } else {
                    localStorage.removeItem(this.STORAGE_KEYS.REMEMBER);
                }

                return { success: true, user: session };
            }

            return { success: false, error: 'Invalid username or password' };
        } catch (error) {
            console.error('Login error:', error);
            return { success: false, error: 'Unable to connect to server. Make sure the backend is running.' };
        }
    },

    /**
     * Log out current user
     */
    logout() {
        localStorage.removeItem(this.STORAGE_KEYS.SESSION);
        window.location.href = 'index.html';
    },

    /**
     * Check if user is currently authenticated
     * @returns {boolean}
     */
    isAuthenticated() {
        const session = this.getSession();
        if (!session) return false;

        // Check if session has expired
        const expiresAt = new Date(session.expiresAt);
        if (new Date() > expiresAt) {
            this.logout();
            return false;
        }

        return true;
    },

    /**
     * Get current session data
     * @returns {object|null}
     */
    getSession() {
        const sessionStr = localStorage.getItem(this.STORAGE_KEYS.SESSION);
        if (!sessionStr) return null;

        try {
            return JSON.parse(sessionStr);
        } catch {
            return null;
        }
    },

    /**
     * Get remembered username
     * @returns {string|null}
     */
    getRememberedUser() {
        return localStorage.getItem(this.STORAGE_KEYS.REMEMBER);
    },

    /**
     * Protect a page - redirect to login if not authenticated
     */
    requireAuth() {
        if (!this.isAuthenticated()) {
            window.location.href = 'index.html';
            return false;
        }
        return true;
    }
};

// ============================================
// Login Form Handler
// ============================================

document.addEventListener('DOMContentLoaded', () => {
    const loginForm = document.getElementById('login-form');

    // Only run on login page
    if (!loginForm) return;

    // Check if already logged in
    if (AuthService.isAuthenticated()) {
        window.location.href = 'dashboard.html';
        return;
    }

    // Pre-fill remembered username
    const rememberedUser = AuthService.getRememberedUser();
    if (rememberedUser) {
        document.getElementById('username').value = rememberedUser;
        document.getElementById('remember').checked = true;
    }

    // Form submission handler
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const username = document.getElementById('username').value.trim();
        const password = document.getElementById('password').value;
        const remember = document.getElementById('remember').checked;

        const loginBtn = document.getElementById('login-btn');
        const btnText = document.getElementById('btn-text');
        const btnSpinner = document.getElementById('btn-spinner');
        const alertContainer = document.getElementById('alert-container');
        const alertMessage = document.getElementById('alert-message');

        // Validate inputs
        if (!username || !password) {
            alertMessage.textContent = 'Please enter both username and password';
            alertContainer.classList.add('show');
            return;
        }

        // Show loading state
        loginBtn.disabled = true;
        btnText.textContent = 'Signing in...';
        btnSpinner.classList.remove('hidden');
        alertContainer.classList.remove('show');

        // Attempt login (now async)
        const result = await AuthService.login(username, password, remember);

        if (result.success) {
            btnText.textContent = 'Success!';
            // Redirect to dashboard
            setTimeout(() => {
                window.location.href = 'dashboard.html';
            }, 300);
        } else {
            // Show error
            alertMessage.textContent = result.error;
            alertContainer.classList.add('show');

            // Reset button state
            loginBtn.disabled = false;
            btnText.textContent = 'Sign In';
            btnSpinner.classList.add('hidden');

            // Shake animation on error
            loginForm.classList.add('animate-shake');
            setTimeout(() => loginForm.classList.remove('animate-shake'), 500);
        }
    });
});
