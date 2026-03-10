/**
 * CRM Pro - Data Layer (REST API Version)
 * Handles all CRM data operations via JSON Server REST API
 */

const API_BASE = 'http://localhost:3001';

const DataService = {
    // ============================================
    // Contacts CRUD
    // ============================================

    async getContacts() {
        try {
            const response = await fetch(`${API_BASE}/contacts`);
            return await response.json();
        } catch (error) {
            console.error('Error fetching contacts:', error);
            return [];
        }
    },

    async getContact(id) {
        try {
            const response = await fetch(`${API_BASE}/contacts/${id}`);
            return await response.json();
        } catch (error) {
            console.error('Error fetching contact:', error);
            return null;
        }
    },

    async addContact(contact) {
        try {
            const response = await fetch(`${API_BASE}/contacts`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ...contact,
                    id: Date.now().toString(),
                    createdAt: new Date().toISOString()
                })
            });
            return await response.json();
        } catch (error) {
            console.error('Error adding contact:', error);
            return null;
        }
    },

    async updateContact(id, updates) {
        try {
            const response = await fetch(`${API_BASE}/contacts/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updates)
            });
            return await response.json();
        } catch (error) {
            console.error('Error updating contact:', error);
            return null;
        }
    },

    async deleteContact(id) {
        try {
            // Delete contact
            await fetch(`${API_BASE}/contacts/${id}`, { method: 'DELETE' });

            // Also delete related deals
            const deals = await this.getDeals();
            for (const deal of deals.filter(d => d.contactId === id)) {
                await fetch(`${API_BASE}/deals/${deal.id}`, { method: 'DELETE' });
            }

            // Also delete related activities
            const activities = await this.getActivities();
            for (const activity of activities.filter(a => a.contactId === id)) {
                await fetch(`${API_BASE}/activities/${activity.id}`, { method: 'DELETE' });
            }
        } catch (error) {
            console.error('Error deleting contact:', error);
        }
    },

    // ============================================
    // Deals CRUD
    // ============================================

    async getDeals() {
        try {
            const response = await fetch(`${API_BASE}/deals`);
            return await response.json();
        } catch (error) {
            console.error('Error fetching deals:', error);
            return [];
        }
    },

    async getDeal(id) {
        try {
            const response = await fetch(`${API_BASE}/deals/${id}`);
            return await response.json();
        } catch (error) {
            console.error('Error fetching deal:', error);
            return null;
        }
    },

    async addDeal(deal) {
        try {
            const response = await fetch(`${API_BASE}/deals`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ...deal,
                    id: Date.now().toString(),
                    createdAt: new Date().toISOString()
                })
            });
            return await response.json();
        } catch (error) {
            console.error('Error adding deal:', error);
            return null;
        }
    },

    async updateDeal(id, updates) {
        try {
            const response = await fetch(`${API_BASE}/deals/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updates)
            });
            return await response.json();
        } catch (error) {
            console.error('Error updating deal:', error);
            return null;
        }
    },

    async deleteDeal(id) {
        try {
            await fetch(`${API_BASE}/deals/${id}`, { method: 'DELETE' });
        } catch (error) {
            console.error('Error deleting deal:', error);
        }
    },

    // ============================================
    // Activities CRUD
    // ============================================

    async getActivities() {
        try {
            const response = await fetch(`${API_BASE}/activities?_sort=createdAt&_order=desc`);
            return await response.json();
        } catch (error) {
            console.error('Error fetching activities:', error);
            return [];
        }
    },

    async addActivity(activity) {
        try {
            const response = await fetch(`${API_BASE}/activities`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ...activity,
                    id: Date.now().toString(),
                    createdAt: new Date().toISOString()
                })
            });
            return await response.json();
        } catch (error) {
            console.error('Error adding activity:', error);
            return null;
        }
    },

    async deleteActivity(id) {
        try {
            await fetch(`${API_BASE}/activities/${id}`, { method: 'DELETE' });
        } catch (error) {
            console.error('Error deleting activity:', error);
        }
    },

    // ============================================
    // Statistics & Analytics
    // ============================================

    async getStats() {
        try {
            const [contacts, deals, activities] = await Promise.all([
                this.getContacts(),
                this.getDeals(),
                this.getActivities()
            ]);

            const totalRevenue = deals
                .filter(d => d.stage === 'closed-won')
                .reduce((sum, d) => sum + d.value, 0);

            const pipelineValue = deals
                .filter(d => !['closed-won', 'closed-lost'].includes(d.stage))
                .reduce((sum, d) => sum + d.value, 0);

            const wonDeals = deals.filter(d => d.stage === 'closed-won').length;
            const lostDeals = deals.filter(d => d.stage === 'closed-lost').length;
            const conversionRate = wonDeals + lostDeals > 0
                ? Math.round((wonDeals / (wonDeals + lostDeals)) * 100)
                : 0;

            return {
                totalContacts: contacts.length,
                activeContacts: contacts.filter(c => c.status === 'active').length,
                totalDeals: deals.length,
                openDeals: deals.filter(d => !['closed-won', 'closed-lost'].includes(d.stage)).length,
                totalRevenue,
                pipelineValue,
                conversionRate,
                recentActivities: activities.slice(0, 5)
            };
        } catch (error) {
            console.error('Error getting stats:', error);
            return {
                totalContacts: 0,
                activeContacts: 0,
                totalDeals: 0,
                openDeals: 0,
                totalRevenue: 0,
                pipelineValue: 0,
                conversionRate: 0,
                recentActivities: []
            };
        }
    },

    async getDealsByStage() {
        const deals = await this.getDeals();
        const stages = ['lead', 'qualified', 'proposal', 'closed-won', 'closed-lost'];

        return stages.map(stage => ({
            stage,
            deals: deals.filter(d => d.stage === stage),
            totalValue: deals.filter(d => d.stage === stage).reduce((sum, d) => sum + d.value, 0)
        }));
    },

    // ============================================
    // Search
    // ============================================

    async search(query) {
        const q = query.toLowerCase();
        const [contacts, deals] = await Promise.all([
            this.getContacts(),
            this.getDeals()
        ]);

        return {
            contacts: contacts.filter(c =>
                c.firstName.toLowerCase().includes(q) ||
                c.lastName.toLowerCase().includes(q) ||
                c.email.toLowerCase().includes(q) ||
                c.company.toLowerCase().includes(q)
            ),
            deals: deals.filter(d =>
                d.title.toLowerCase().includes(q)
            )
        };
    },

    // ============================================
    // Users (for authentication)
    // ============================================

    async getUsers() {
        try {
            const response = await fetch(`${API_BASE}/users`);
            return await response.json();
        } catch (error) {
            console.error('Error fetching users:', error);
            return [];
        }
    },

    async findUser(username, password) {
        const users = await this.getUsers();
        return users.find(
            u => u.username.toLowerCase() === username.toLowerCase() && u.password === password
        );
    }
};

// No initialization needed - data is in db.json
