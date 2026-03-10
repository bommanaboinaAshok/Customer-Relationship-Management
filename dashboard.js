
document.addEventListener('DOMContentLoaded', async () => {
  // Check authentication
  if (!AuthService.requireAuth()) return;

  // Initialize Lucide icons
  lucide.createIcons();

  // Load user info
  loadUserInfo();

  // Load dashboard data
  await loadDashboard();

  // Setup event listeners
  setupNavigation();
  setupSidebar();
  setupSearch();
  setupModals();
  setupLogout();
});

// ============================================
// User Info
// ============================================

function loadUserInfo() {
  const session = AuthService.getSession();
  if (session) {
    document.getElementById('user-name').textContent = session.name;
    document.getElementById('user-role').textContent = session.role;
    document.getElementById('user-avatar').textContent = session.name.charAt(0).toUpperCase();
  }
}

// ============================================
// Navigation
// ============================================

function setupNavigation() {
  const navItems = document.querySelectorAll('.nav-item[data-page]');

  navItems.forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const pageId = item.dataset.page;
      navigateTo(pageId);
    });
  });

  // Also handle links with data-page attribute (like "View all")
  document.querySelectorAll('a[data-page]').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      navigateTo(link.dataset.page);
    });
  });
}

function navigateTo(pageId) {
  // Update nav active state
  document.querySelectorAll('.nav-item[data-page]').forEach(item => {
    item.classList.toggle('active', item.dataset.page === pageId);
  });

  // Show corresponding page
  document.querySelectorAll('.page').forEach(page => {
    page.classList.toggle('active', page.id === `page-${pageId}`);
  });

  // Load page-specific data
  loadPageData(pageId);

  // Close mobile sidebar
  document.getElementById('sidebar').classList.remove('show');
}

async function loadPageData(pageId) {
  switch (pageId) {
    case 'dashboard':
      await loadDashboard();
      break;
    case 'contacts':
      await loadContacts();
      break;
    case 'deals':
      await loadDeals();
      break;
    case 'activities':
      await loadActivities();
      break;
    case 'pipeline':
      await loadPipeline();
      break;
  }
}

// ============================================
// Sidebar
// ============================================

function setupSidebar() {
  const sidebar = document.getElementById('sidebar');
  const toggleBtn = document.getElementById('sidebar-toggle');
  const mobileBtn = document.getElementById('mobile-menu-btn');

  toggleBtn?.addEventListener('click', () => {
    sidebar.classList.toggle('collapsed');
  });

  mobileBtn?.addEventListener('click', () => {
    sidebar.classList.toggle('show');
  });

  // Close sidebar on outside click (mobile)
  document.addEventListener('click', (e) => {
    if (window.innerWidth <= 1024) {
      if (!sidebar.contains(e.target) && !mobileBtn.contains(e.target)) {
        sidebar.classList.remove('show');
      }
    }
  });
}

// ============================================
// Search
// ============================================

function setupSearch() {
  const searchInput = document.getElementById('global-search');

  searchInput?.addEventListener('input', debounce(async (e) => {
    const query = e.target.value.trim();
    if (query.length >= 2) {
      const results = await DataService.search(query);
      console.log('Search results:', results);
      // Could show a dropdown with results
    }
  }, 300));
}

// ============================================
// Dashboard
// ============================================

async function loadDashboard() {
  const stats = await DataService.getStats();

  // Update stats
  document.getElementById('stat-contacts').textContent = stats.totalContacts;
  document.getElementById('stat-deals').textContent = stats.openDeals;
  document.getElementById('stat-revenue').textContent = formatCurrency(stats.totalRevenue);
  document.getElementById('stat-conversion').textContent = `${stats.conversionRate}%`;
  document.getElementById('pipeline-value').textContent = `${formatCurrency(stats.pipelineValue)} in pipeline`;

  // Update nav badges
  document.getElementById('contacts-count').textContent = stats.totalContacts;
  document.getElementById('deals-count').textContent = stats.openDeals;

  // Load pipeline stages
  await loadPipelineStages();

  // Load recent activities
  loadRecentActivities(stats.recentActivities);

  // Refresh icons
  lucide.createIcons();
}

async function loadPipelineStages() {
  const stagesContainer = document.getElementById('pipeline-stages');
  const dealsByStage = await DataService.getDealsByStage();

  const stageColors = {
    'lead': 'var(--neutral-400)',
    'qualified': 'var(--info-500)',
    'proposal': 'var(--warning-500)',
    'closed-won': 'var(--success-500)',
    'closed-lost': 'var(--danger-500)'
  };

  const stageNames = {
    'lead': 'Lead',
    'qualified': 'Qualified',
    'proposal': 'Proposal',
    'closed-won': 'Won',
    'closed-lost': 'Lost'
  };

  const maxValue = Math.max(...dealsByStage.map(s => s.totalValue), 1);

  stagesContainer.innerHTML = dealsByStage.map(stage => `
    <div class="pipeline-stage">
      <div class="stage-bar">
        <div class="stage-bar-fill" style="width: ${(stage.totalValue / maxValue) * 100}%; background: ${stageColors[stage.stage]}"></div>
      </div>
      <span class="stage-name">${stageNames[stage.stage]}</span>
      <span class="stage-value">${stage.deals.length}</span>
    </div>
  `).join('');
}

async function loadRecentActivities(activities) {
  const container = document.getElementById('activity-list');

  if (activities.length === 0) {
    container.innerHTML = '<p class="text-muted text-center">No recent activities</p>';
    return;
  }

  const iconMap = {
    'call': 'phone',
    'email': 'mail',
    'meeting': 'calendar',
    'note': 'sticky-note'
  };

  const activityHtml = await Promise.all(activities.map(async activity => {
    const contact = await DataService.getContact(activity.contactId);
    return `
      <div class="activity-item">
        <div class="activity-icon ${activity.type}">
          <i data-lucide="${iconMap[activity.type]}"></i>
        </div>
        <div class="activity-content">
          <div class="activity-title">${contact ? `${contact.firstName} ${contact.lastName}` : 'Unknown Contact'}</div>
          <div class="activity-description">${activity.description}</div>
        </div>
        <span class="activity-time">${formatRelativeTime(activity.createdAt)}</span>
      </div>
    `;
  }));

  container.innerHTML = activityHtml.join('');
}

// ============================================
// Contacts
// ============================================

async function loadContacts() {
  const tbody = document.getElementById('contacts-tbody');
  const contacts = await DataService.getContacts();

  if (contacts.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">No contacts yet</td></tr>';
    return;
  }

  tbody.innerHTML = contacts.map(contact => `
    <tr data-id="${contact.id}">
      <td>
        <div class="contact-cell">
          <div class="avatar">${contact.firstName.charAt(0)}${contact.lastName.charAt(0)}</div>
          <div class="contact-info">
            <span class="contact-name">${contact.firstName} ${contact.lastName}</span>
            <span class="contact-position">${contact.position}</span>
          </div>
        </div>
      </td>
      <td>${contact.company}</td>
      <td>${contact.email}</td>
      <td>${contact.phone}</td>
      <td><span class="badge badge-${contact.status === 'active' ? 'success' : contact.status === 'lead' ? 'warning' : 'secondary'}">${capitalize(contact.status)}</span></td>
      <td>
        <button class="action-btn" onclick="editContact('${contact.id}')" title="Edit">
          <i data-lucide="pencil"></i>
        </button>
        <button class="action-btn danger" onclick="deleteContact('${contact.id}')" title="Delete">
          <i data-lucide="trash-2"></i>
        </button>
      </td>
    </tr>
  `).join('');

  lucide.createIcons();

  // Setup add contact button
  document.getElementById('add-contact-btn').onclick = () => showContactModal();
}

async function showContactModal(contactId = null) {
  const contact = contactId ? await DataService.getContact(contactId) : null;
  const isEdit = !!contact;

  showModal(isEdit ? 'Edit Contact' : 'Add Contact', `
    <form id="contact-form">
      <div class="form-group">
        <label class="form-label">First Name</label>
        <input type="text" class="form-input" name="firstName" value="${contact?.firstName || ''}" required>
      </div>
      <div class="form-group">
        <label class="form-label">Last Name</label>
        <input type="text" class="form-input" name="lastName" value="${contact?.lastName || ''}" required>
      </div>
      <div class="form-group">
        <label class="form-label">Email</label>
        <input type="email" class="form-input" name="email" value="${contact?.email || ''}" required>
      </div>
      <div class="form-group">
        <label class="form-label">Phone</label>
        <input type="tel" class="form-input" name="phone" value="${contact?.phone || ''}">
      </div>
      <div class="form-group">
        <label class="form-label">Company</label>
        <input type="text" class="form-input" name="company" value="${contact?.company || ''}">
      </div>
      <div class="form-group">
        <label class="form-label">Position</label>
        <input type="text" class="form-input" name="position" value="${contact?.position || ''}">
      </div>
      <div class="form-group">
        <label class="form-label">Status</label>
        <select class="form-input" name="status">
          <option value="lead" ${contact?.status === 'lead' ? 'selected' : ''}>Lead</option>
          <option value="active" ${contact?.status === 'active' ? 'selected' : ''}>Active</option>
          <option value="inactive" ${contact?.status === 'inactive' ? 'selected' : ''}>Inactive</option>
        </select>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-secondary" onclick="hideModal()">Cancel</button>
        <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Add Contact'}</button>
      </div>
    </form>
  `);

  document.getElementById('contact-form').onsubmit = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = Object.fromEntries(formData);

    if (isEdit) {
      await DataService.updateContact(contactId, data);
    } else {
      await DataService.addContact(data);
    }

    hideModal();
    await loadContacts();
    await loadDashboard();
  };
}

async function editContact(id) {
  await showContactModal(id);
}

async function deleteContact(id) {
  if (confirm('Are you sure you want to delete this contact? This will also delete related deals and activities.')) {
    await DataService.deleteContact(id);
    await loadContacts();
    await loadDashboard();
  }
}

// ============================================
// Deals
// ============================================

async function loadDeals() {
  const tbody = document.getElementById('deals-tbody');
  const deals = await DataService.getDeals();

  if (deals.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">No deals yet</td></tr>';
    return;
  }

  const stageColors = {
    'lead': 'warning',
    'qualified': 'info',
    'proposal': 'primary',
    'closed-won': 'success',
    'closed-lost': 'danger'
  };

  const stageNames = {
    'lead': 'Lead',
    'qualified': 'Qualified',
    'proposal': 'Proposal',
    'closed-won': 'Won',
    'closed-lost': 'Lost'
  };

  const dealsHtml = await Promise.all(deals.map(async deal => {
    const contact = await DataService.getContact(deal.contactId);
    return `
      <tr data-id="${deal.id}">
        <td>
          <strong>${deal.title}</strong>
        </td>
        <td>${contact ? `${contact.firstName} ${contact.lastName}` : 'N/A'}</td>
        <td><strong class="text-success">${formatCurrency(deal.value)}</strong></td>
        <td><span class="badge badge-${stageColors[deal.stage]}">${stageNames[deal.stage]}</span></td>
        <td>${formatDate(deal.expectedClose)}</td>
        <td>
          <button class="action-btn" onclick="editDeal('${deal.id}')" title="Edit">
            <i data-lucide="pencil"></i>
          </button>
          <button class="action-btn danger" onclick="deleteDeal('${deal.id}')" title="Delete">
            <i data-lucide="trash-2"></i>
          </button>
        </td>
      </tr>
    `;
  }));

  tbody.innerHTML = dealsHtml.join('');

  lucide.createIcons();

  // Setup add deal button
  document.getElementById('add-deal-btn').onclick = () => showDealModal();
}

async function showDealModal(dealId = null) {
  const deal = dealId ? await DataService.getDeal(dealId) : null;
  const isEdit = !!deal;
  const contacts = await DataService.getContacts();

  showModal(isEdit ? 'Edit Deal' : 'Add Deal', `
    <form id="deal-form">
      <div class="form-group">
        <label class="form-label">Deal Title</label>
        <input type="text" class="form-input" name="title" value="${deal?.title || ''}" required>
      </div>
      <div class="form-group">
        <label class="form-label">Contact</label>
        <select class="form-input" name="contactId" required>
          <option value="">Select a contact</option>
          ${contacts.map(c => `<option value="${c.id}" ${deal?.contactId === c.id ? 'selected' : ''}>${c.firstName} ${c.lastName}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Value ($)</label>
        <input type="number" class="form-input" name="value" value="${deal?.value || ''}" min="0" required>
      </div>
      <div class="form-group">
        <label class="form-label">Stage</label>
        <select class="form-input" name="stage" required>
          <option value="lead" ${deal?.stage === 'lead' ? 'selected' : ''}>Lead</option>
          <option value="qualified" ${deal?.stage === 'qualified' ? 'selected' : ''}>Qualified</option>
          <option value="proposal" ${deal?.stage === 'proposal' ? 'selected' : ''}>Proposal</option>
          <option value="closed-won" ${deal?.stage === 'closed-won' ? 'selected' : ''}>Closed Won</option>
          <option value="closed-lost" ${deal?.stage === 'closed-lost' ? 'selected' : ''}>Closed Lost</option>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Probability (%)</label>
        <input type="number" class="form-input" name="probability" value="${deal?.probability || 50}" min="0" max="100">
      </div>
      <div class="form-group">
        <label class="form-label">Expected Close Date</label>
        <input type="date" class="form-input" name="expectedClose" value="${deal?.expectedClose || ''}">
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-secondary" onclick="hideModal()">Cancel</button>
        <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Add Deal'}</button>
      </div>
    </form>
  `);

  document.getElementById('deal-form').onsubmit = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = Object.fromEntries(formData);
    data.value = parseInt(data.value);
    data.probability = parseInt(data.probability);

    if (isEdit) {
      await DataService.updateDeal(dealId, data);
    } else {
      await DataService.addDeal(data);
    }

    hideModal();
    await loadDeals();
    await loadDashboard();
  };
}

async function editDeal(id) {
  await showDealModal(id);
}

async function deleteDeal(id) {
  if (confirm('Are you sure you want to delete this deal?')) {
    await DataService.deleteDeal(id);
    await loadDeals();
    await loadDashboard();
  }
}

// ============================================
// Activities
// ============================================

async function loadActivities() {
  const container = document.getElementById('activities-timeline');
  const activities = await DataService.getActivities();

  if (activities.length === 0) {
    container.innerHTML = '<p class="text-muted text-center">No activities yet</p>';
    return;
  }

  const iconMap = {
    'call': 'phone',
    'email': 'mail',
    'meeting': 'calendar',
    'note': 'sticky-note'
  };

  const typeNames = {
    'call': 'Phone Call',
    'email': 'Email',
    'meeting': 'Meeting',
    'note': 'Note'
  };

  const activitiesHtml = await Promise.all(activities.map(async activity => {
    const contact = await DataService.getContact(activity.contactId);
    return `
      <div class="timeline-item">
        <div class="timeline-dot ${activity.type}">
          <i data-lucide="${iconMap[activity.type]}"></i>
        </div>
        <div class="timeline-content">
          <div class="timeline-header">
            <span class="timeline-title">${typeNames[activity.type]} with ${contact ? `${contact.firstName} ${contact.lastName}` : 'Unknown'}</span>
            <span class="timeline-time">${formatRelativeTime(activity.createdAt)}</span>
          </div>
          <p class="timeline-body">${activity.description}</p>
        </div>
      </div>
    `;
  }));

  container.innerHTML = activitiesHtml.join('');

  lucide.createIcons();

  // Setup add activity button
  document.getElementById('add-activity-btn').onclick = () => showActivityModal();
}

async function showActivityModal() {
  const contacts = await DataService.getContacts();

  showModal('Log Activity', `
    <form id="activity-form">
      <div class="form-group">
        <label class="form-label">Type</label>
        <select class="form-input" name="type" required>
          <option value="call">Phone Call</option>
          <option value="email">Email</option>
          <option value="meeting">Meeting</option>
          <option value="note">Note</option>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Contact</label>
        <select class="form-input" name="contactId" required>
          <option value="">Select a contact</option>
          ${contacts.map(c => `<option value="${c.id}">${c.firstName} ${c.lastName}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Description</label>
        <textarea class="form-input" name="description" rows="3" required placeholder="What happened?"></textarea>
      </div>
      <div class="form-group">
        <label class="form-label">Duration (minutes)</label>
        <input type="number" class="form-input" name="duration" min="0" placeholder="Optional">
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-secondary" onclick="hideModal()">Cancel</button>
        <button type="submit" class="btn btn-primary">Log Activity</button>
      </div>
    </form>
  `);

  document.getElementById('activity-form').onsubmit = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const data = Object.fromEntries(formData);
    data.duration = data.duration ? parseInt(data.duration) : null;

    await DataService.addActivity(data);
    hideModal();
    await loadActivities();
    await loadDashboard();
  };
}

// ============================================
// Pipeline (Kanban)
// ============================================

async function loadPipeline() {
  const container = document.getElementById('kanban-board');
  const dealsByStage = await DataService.getDealsByStage();

  const stageNames = {
    'lead': 'Lead',
    'qualified': 'Qualified',
    'proposal': 'Proposal',
    'closed-won': 'Won',
    'closed-lost': 'Lost'
  };

  const columnsHtml = await Promise.all(dealsByStage.map(async stage => {
    const cardsHtml = await Promise.all(stage.deals.map(async deal => {
      const contact = await DataService.getContact(deal.contactId);
      return `
        <div class="kanban-card" onclick="editDeal('${deal.id}')">
          <div class="kanban-card-title">${deal.title}</div>
          <div class="kanban-card-meta">
            <span>${contact ? contact.company : 'N/A'}</span>
            <span class="kanban-card-value">${formatCurrency(deal.value)}</span>
          </div>
        </div>
      `;
    }));

    return `
      <div class="kanban-column" data-stage="${stage.stage}">
        <div class="kanban-header">
          <span class="kanban-title">${stageNames[stage.stage]}</span>
          <span class="kanban-count">${stage.deals.length}</span>
        </div>
        <div class="kanban-cards">
          ${cardsHtml.join('')}
        </div>
      </div>
    `;
  }));

  container.innerHTML = columnsHtml.join('');

  lucide.createIcons();
}

// ============================================
// Modal System
// ============================================

function setupModals() {
  const overlay = document.getElementById('modal-overlay');
  const closeBtn = document.getElementById('modal-close');

  closeBtn?.addEventListener('click', hideModal);
  overlay?.addEventListener('click', (e) => {
    if (e.target === overlay) hideModal();
  });

  // Close on Escape key
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') hideModal();
  });
}

function showModal(title, content) {
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').innerHTML = content;
  document.getElementById('modal-overlay').classList.add('show');
  lucide.createIcons();
}

function hideModal() {
  document.getElementById('modal-overlay').classList.remove('show');
}

// ============================================
// Logout
// ============================================

function setupLogout() {
  document.getElementById('logout-btn')?.addEventListener('click', () => {
    if (confirm('Are you sure you want to logout?')) {
      AuthService.logout();
    }
  });
}

// ============================================
// Utility Functions
// ============================================

function formatCurrency(value) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(value);
}

function formatDate(dateStr) {
  if (!dateStr) return 'N/A';
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

function formatRelativeTime(dateStr) {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now - date;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatDate(dateStr);
}

function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}
