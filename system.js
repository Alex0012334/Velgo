// Production Management System - JavaScript Module

class ProductionSystem {
    constructor() {
        this.ADMIN_PASSWORD = 'velgo26';
        this.SCRIPT_DATA_URL = 'https://script.google.com/macros/s/AKfycbztXdtDKTF0Hs_TA9YZKXOD9YA4A35W-V_J_M2WMY2dpjLx0OxSMkJDmko_Bfr-yEOo6Q/exec';
        this.DATA_JSON_URL = 'data.json';
        this.GOOGLE_DRIVE_FOLDER_ID = '1FCTdnjTVgv1xnrrLYU7Nb1VoyM1FiVvD';
        this.GOOGLE_DRIVE_EMBED_URL = `https://drive.google.com/embeddedfolderview?id=${this.GOOGLE_DRIVE_FOLDER_ID}#grid`;

        this.currentUser = null;
        this.users = [];
        this.tasks = [];
        this.categories = [];
        this.active3DViewer = null;
        this.occtPromise = null;
        this.currentFileContext = null;
        this.bomDepartmentFilter = 'all';
        this.initializeDatabase();
    }

    async initializeDatabase() {
        const storedUsers = JSON.parse(localStorage.getItem('users') || '[]');
        const storedTasks = JSON.parse(localStorage.getItem('tasks') || '[]');
        const storedCategories = JSON.parse(localStorage.getItem('categories') || '[]');
        
        // If we have data in localStorage, use it (priority to local data)
        if (storedUsers && storedUsers.length > 0) {
            this.users = storedUsers;
            this.tasks = storedTasks;
            this.categories = storedCategories.length > 0 ? this.normalizeCategories(storedCategories) : this.getDefaultCategories();
            this.ensurePricesBomCategoryExists();
            console.log('Loaded from localStorage:', this.users.length, 'users');
            return;
        }
        
        // Otherwise try to load from Apps Script
        const loaded = await this.loadDataFromScript();
        if (!loaded) {
            // If Apps Script failed, try data.json
            await this.loadDataFromJson();
        }
        
        // If still empty, use defaults
        if (!this.users || this.users.length === 0) {
            this.users = [
                { id: 1, name: 'John Doe', username: 'johndoe', position: 'Senior Engineer', roles: ['Mechanic part', 'Electrical part'] },
                { id: 2, name: 'Jane Smith', username: 'janesmith', position: 'Project Manager', roles: ['Software part', 'CEO'] }
            ];
            localStorage.setItem('users', JSON.stringify(this.users));
        }

        if (!this.categories || this.categories.length === 0) {
            this.categories = this.getDefaultCategories();
            localStorage.setItem('categories', JSON.stringify(this.categories));
        }

        this.ensurePricesBomCategoryExists();
    }

    async loadDataFromScript() {
        if (!this.SCRIPT_DATA_URL) {
            console.warn('Script data URL is not configured.');
            return false;
        }

        try {
            const response = await fetch(this.SCRIPT_DATA_URL);
            if (!response.ok) {
                console.warn('Apps Script data fetch failed:', response.statusText);
                return false;
            }

            const data = await response.json();
            if (!data) {
                return false;
            }

            // Only update local data if Apps Script has actual data
            let hasData = false;

            if (Array.isArray(data)) {
                if (data.length > 0) {
                    this.users = data.map(user => ({
                        ...user,
                        roles: Array.isArray(user.roles) ? user.roles : []
                    }));
                    hasData = true;
                }
            } else {
                if (Array.isArray(data.users) && data.users.length > 0) {
                    this.users = data.users.map(user => ({
                        ...user,
                        roles: Array.isArray(user.roles) ? user.roles : []
                    }));
                    hasData = true;
                }
                if (Array.isArray(data.tasks) && data.tasks.length > 0) {
                    this.tasks = data.tasks;
                    hasData = true;
                }
                if (Array.isArray(data.categories) && data.categories.length > 0) {
                    this.categories = this.normalizeCategories(data.categories);
                    hasData = true;
                }
            }

            if (hasData) {
                localStorage.setItem('users', JSON.stringify(this.users));
                localStorage.setItem('tasks', JSON.stringify(this.tasks));
                localStorage.setItem('categories', JSON.stringify(this.categories));
                console.log('Loaded data from Apps Script:', { users: this.users.length, tasks: this.tasks.length, categories: this.categories.length });
                return true;
            } else {
                console.log('Apps Script returned empty data, keeping local data');
                return false;
            }
        } catch (error) {
            console.warn('Unable to load Apps Script data:', error);
            return false;
        }
    }

    async loadDataFromJson() {
        try {
            const response = await fetch(this.DATA_JSON_URL);
            if (!response.ok) {
                console.warn('Local data.json fetch failed:', response.statusText);
                return false;
            }

            const data = await response.json();
            if (!data) {
                return false;
            }

            if (Array.isArray(data.users)) {
                this.users = data.users.map(user => ({
                    ...user,
                    roles: Array.isArray(user.roles) ? user.roles : []
                }));
            }
            if (Array.isArray(data.tasks)) {
                this.tasks = data.tasks;
            }
            if (Array.isArray(data.categories)) {
                this.categories = this.normalizeCategories(data.categories);
            }

            localStorage.setItem('users', JSON.stringify(this.users));
            localStorage.setItem('tasks', JSON.stringify(this.tasks));
            localStorage.setItem('categories', JSON.stringify(this.categories));
            return true;
        } catch (error) {
            console.warn('Unable to load data.json:', error);
            return false;
        }
    }

    async sendDataToScript(payload) {
        if (!this.SCRIPT_DATA_URL) {
            console.warn('Script data URL is not configured.');
            return false;
        }

        try {
            console.log('🚀 Sending payload to Apps Script:', this.SCRIPT_DATA_URL);
            console.log('📦 Payload to send:', JSON.stringify(payload, null, 2));

            const response = await fetch(this.SCRIPT_DATA_URL, {
                method: 'POST',
                body: JSON.stringify(payload)
            });

            console.log('📡 Response status:', response.status);
            const responseText = await response.text();
            console.log('📄 Raw response text:', responseText);

            if (!response.ok) {
                console.error('❌ Apps Script write failed:', response.statusText, responseText);
                return false;
            }

            try {
                const responseJson = JSON.parse(responseText);
                console.log('✅ Parsed response JSON:', responseJson);
                if (responseJson.status === 'ok') {
                    console.log('🎉 Data successfully sent to Apps Script!');
                    return true;
                } else {
                    console.warn('⚠️ Apps Script returned status:', responseJson.status);
                }
            } catch (e) {
                console.log('⚠️ Could not parse response as JSON:', e);
            }

            return true;
        } catch (error) {
            console.error('💥 Unable to send data to Apps Script:', error);
            return false;
        }
    }

    async sendDataToScriptWithResponse(payload) {
        if (!this.SCRIPT_DATA_URL) {
            console.warn('Script data URL is not configured.');
            return null;
        }

        try {
            const response = await fetch(this.SCRIPT_DATA_URL, {
                method: 'POST',
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                return null;
            }

            const text = await response.text();
            try {
                return JSON.parse(text);
            } catch (parseError) {
                return null;
            }
        } catch (error) {
            console.error('Unable to send data with response:', error);
            return null;
        }
    }

    async synchronizeAllData() {
        console.log('🔄 Starting data synchronization...');
        console.log('👥 Current users in memory:', this.users.length);
        console.log('📋 Current tasks in memory:', this.tasks.length);

        const payload = {
            action: 'syncAll',
            users: this.users,
            tasks: this.tasks,
            categories: this.categories
        };

        console.log('📤 Sending payload to Apps Script...');
        const success = await this.sendDataToScript(payload);

        // Always save to localStorage after sync, regardless of success
        this.saveUsers();
        this.saveTasks();

        console.log('💾 Local data saved to localStorage');
        console.log('📊 Sync result:', success ? 'SUCCESS' : 'FAILED');

        return success;
    }

    saveUsers() {
        localStorage.setItem('users', JSON.stringify(this.users));
    }

    saveTasks() {
        localStorage.setItem('tasks', JSON.stringify(this.tasks));
    }

    getNextId() {
        return this.users.length > 0 ? Math.max(...this.users.map(u => u.id)) + 1 : 1;
    }

    login(username) {
        const user = this.users.find(u => u.username === username);
        if (user) {
            this.currentUser = user;
            return true;
        }
        return false;
    }

    logout() {
        this.currentUser = null;
    }

    adminAccess() {
        const password = prompt('Enter admin password:');
        if (password === this.ADMIN_PASSWORD) {
            this.renderWorkersDOM();
            this.showSection('admin-section');
        } else if (password !== null) {
            alert('Invalid password');
        }
    }

    async addUser(name, username, position, roles) {
        if (this.users.some(u => u.username === username)) {
            throw new Error('Username already exists');
        }
        const newUser = { id: this.getNextId(), name, username, position, roles };
        this.users.push(newUser);
        this.saveUsers();
        const success = await this.synchronizeAllData();
        if (!success) {
            console.warn('User added locally, but Apps Script sync failed.');
        }
        return newUser;
    }

    async deleteUser(id) {
        this.users = this.users.filter(u => u.id !== id);
        this.saveUsers();
        const success = await this.synchronizeAllData();
        if (!success) {
            console.warn('User deleted locally, but Apps Script sync failed.');
        }
    }

    async addTask(assignedTo, text, date) {
        const task = { assignedTo, text, date, id: Date.now() };
        this.tasks.push(task);
        this.saveTasks();
        const success = await this.synchronizeAllData();
        if (!success) {
            console.warn('Task added locally, but Apps Script sync failed.');
        }
        return task;
    }

    async updateTask(id, updates) {
        const taskId = Number(id);
        const task = this.tasks.find(t => t.id === taskId);
        if (!task) {
            throw new Error('Task not found');
        }
        Object.assign(task, updates);
        this.saveTasks();
        const success = await this.synchronizeAllData();
        if (!success) {
            console.warn('Task updated locally, but Apps Script sync failed.');
        }
        return task;
    }

    async deleteTask(id) {
        const taskId = Number(id);
        this.tasks = this.tasks.filter(t => t.id !== taskId);
        this.saveTasks();
        const success = await this.synchronizeAllData();
        if (!success) {
            console.warn('Task deleted locally, but Apps Script sync failed.');
        }
        return success;
    }

    getUserTasks(username) {
        return this.tasks.filter(task => task.assignedTo === username);
    }

    getAllTasks() {
        return this.tasks;
    }

    getDefaultCategories() {
        return [
            { id: 1, name: 'Mechanic part', subcategories: ['Engine', 'Chassis'], files: {} },
            { id: 2, name: 'Electrical part', subcategories: ['Wiring', 'Sensors'], files: {} },
            { id: 3, name: 'Software part', subcategories: ['Frontend', 'Backend'], files: {} },
            { id: 4, name: 'Media part', subcategories: ['Graphics', 'Content'], files: {} },
            { id: 5, name: 'CEO', subcategories: [], files: {} },
            { id: 6, name: 'Prices and BOM', subcategories: [], files: {}, bomData: {} }
        ];
    }

    saveCategories() {
        localStorage.setItem('categories', JSON.stringify(this.categories));
    }

    normalizeCategories(categories) {
        return categories.map(cat => ({
            ...cat,
            subcategories: Array.isArray(cat.subcategories) ? cat.subcategories : [],
            files: cat.files || {},
            bomData: cat.bomData || {}
        }));
    }

    ensurePricesBomCategoryExists() {
        const exists = this.categories.some(cat => String(cat.name).toLowerCase() === 'prices and bom');
        if (!exists) {
            this.categories.push({ id: Date.now(), name: 'Prices and BOM', subcategories: [], files: {}, bomData: {} });
            this.saveCategories();
        }
    }

    getCategoryByName(name) {
        return this.categories.find(cat => cat.name === name);
    }

    getCategoryUsers(categoryName) {
        return this.users.filter(user => Array.isArray(user.roles) && user.roles.includes(categoryName));
    }

    getCategoryTasks(categoryName) {
        const users = this.getCategoryUsers(categoryName).map(user => user.username);
        return this.tasks.filter(task => users.includes(task.assignedTo));
    }

    renderCategories(roles) {
        if (roles.includes('CEO')) {
            return this.categories.map(cat => cat.name);
        }
        return this.categories.filter(cat => roles.includes(cat.name)).map(cat => cat.name);
    }

    renderTasks(username, isCEO = false) {
        let tasks;
        if (isCEO) {
            tasks = this.tasks;
        } else {
            tasks = this.getUserTasks(username);
        }
        return tasks;
    }

    populateUserSelect() {
        return this.users.map(user => ({ value: user.username, label: `${user.name} (${user.username})` }));
    }

    // DOM manipulation methods
    showSection(sectionId) {
        ['login-section', 'admin-section', 'user-dashboard-section', 'category-section', 'subcategory-section'].forEach(id => {
            document.getElementById(id).classList.add('hidden');
        });
        document.getElementById(sectionId).classList.remove('hidden');
    }

    fillSidebar(user) {
        document.getElementById('sidebar-name').textContent = user.name;
        document.getElementById('sidebar-username').textContent = user.username;
        document.getElementById('sidebar-position').textContent = user.position;
    }

    renderCategoriesDOM(roles) {
        const categories = this.renderCategories(roles);
        const container = document.getElementById('categories-container');

        container.innerHTML = categories.map(category => `
            <div class="bg-slate-900 rounded-lg shadow-2xl p-6 border border-slate-700 hover:bg-slate-800 transition cursor-pointer" onclick="system.openCategory('${category}')">
                <h3 class="text-xl font-bold text-zinc-100 mb-4">${category}</h3>
                <p class="text-slate-300">Click to view section details</p>
            </div>
        `).join('');
    }

    renderCategoryPage(categoryName) {
        const category = this.getCategoryByName(categoryName);
        if (!category) {
            alert('Category not found');
            return;
        }

        const defaultContent = document.getElementById('department-default-content');
        const bomContent = document.getElementById('department-bom-content');

        const isCEO = (this.currentUser?.roles || []).includes('CEO');
        const users = this.getCategoryUsers(categoryName);
        const tasks = this.getCategoryTasks(categoryName);

        document.getElementById('department-name').textContent = category.name;

        if (String(category.name).toLowerCase() === 'prices and bom') {
            if (defaultContent) {
                defaultContent.classList.add('hidden');
            }
            if (bomContent) {
                bomContent.classList.remove('hidden');
            }
            this.renderPricesBomPanel(category.name);
            document.getElementById('department-actions').innerHTML = '';
            this.showSection('category-section');
            return;
        }

        if (defaultContent) {
            defaultContent.classList.remove('hidden');
        }
        if (bomContent) {
            bomContent.classList.add('hidden');
            bomContent.innerHTML = '';
        }

        document.getElementById('department-users-list').innerHTML = users.length > 0
            ? users.map(user => `<li class="text-slate-100">${user.name} (${user.username})</li>`).join('')
            : '<li class="text-slate-400">No team members in this department.</li>';
        document.getElementById('department-tasks-list').innerHTML = tasks.length > 0
            ? tasks.map(task => `
                <li class="bg-slate-800 rounded-lg p-4 border border-slate-700 mb-3">
                    <p class="text-slate-100 mb-1">${task.text}</p>
                    <p class="text-slate-400 text-sm">Assigned to: ${task.assignedTo}</p>
                    <p class="text-slate-400 text-sm">Due: ${task.date}</p>
                </li>
            `).join('')
            : '<li class="text-slate-400">No tasks for this department.</li>';

        const subcategories = Array.isArray(category.subcategories) ? category.subcategories : [];
        document.getElementById('department-subcategories-list').innerHTML = subcategories.length > 0
            ? subcategories.map(subcategory => `
                <li class="bg-slate-800 rounded-lg p-4 border border-slate-700 mb-3 flex items-center justify-between">
                        <button onclick="system.openSubcategory('${category.name}', '${subcategory}')" class="flex-1 text-left text-slate-100 font-semibold hover:text-blue-400 transition">${subcategory}</button>
                    ${isCEO ? `
                        <span class="flex gap-2">
                            <button onclick="system.renameSubcategory('${category.name}', '${subcategory}')" class="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold py-1 px-3 rounded transition">Edit</button>
                            <button onclick="system.deleteSubcategory('${category.name}', '${subcategory}')" class="bg-red-600 hover:bg-red-700 text-white text-xs font-semibold py-1 px-3 rounded transition">Delete</button>
                        </span>
                    ` : ''}
                </li>
            `).join('')
            : '<li class="text-slate-400">No subdepartments yet.</li>';

        const addSubcategoryBtn = document.getElementById('add-subcategory-btn');
        if (addSubcategoryBtn) {
            if (isCEO) {
                addSubcategoryBtn.classList.remove('hidden');
                addSubcategoryBtn.onclick = () => this.promptAddSubcategory(category.name);
            } else {
                addSubcategoryBtn.classList.add('hidden');
            }
        }

        document.getElementById('department-actions').innerHTML = '';
        this.showSection('category-section');
    }

    getBomSourceDepartmentNames() {
        return ['Mechanic part', 'Electrical part'];
    }

    collectBomFiles() {
        const sourceSet = new Set(this.getBomSourceDepartmentNames());
        const result = [];

        this.categories.forEach(category => {
            if (!sourceSet.has(category.name)) {
                return;
            }

            const filesBySub = category.files || {};
            Object.keys(filesBySub).forEach(subcategoryName => {
                const files = Array.isArray(filesBySub[subcategoryName]) ? filesBySub[subcategoryName] : [];
                files.forEach((file, index) => {
                    const key = file.driveFileId || `${category.name}|${subcategoryName}|${file.name}|${file.uploadedAt || index}`;
                    result.push({
                        key,
                        department: category.name,
                        subcategory: subcategoryName,
                        fileName: file.name,
                        fileRef: file
                    });
                });
            });
        });

        return result;
    }

    renderPricesBomPanel(categoryName) {
        const bomCategory = this.getCategoryByName(categoryName);
        if (!bomCategory) {
            return;
        }
        if (!bomCategory.bomData) {
            bomCategory.bomData = {};
        }

        const bomContainer = document.getElementById('department-bom-content');
        if (!bomContainer) {
            return;
        }

        const files = this.collectBomFiles();
        const departmentFilter = this.bomDepartmentFilter || 'all';
        const visibleFiles = files.filter(item => departmentFilter === 'all' || item.department === departmentFilter);

        let totalBuildCost = 0;

        const rows = visibleFiles.map(item => {
            const bomItem = bomCategory.bomData[item.key] || { stock: 0, totalPrice: 0, qtyPerBuild: 0 };
            const stock = Number(bomItem.stock) || 0;
            const totalPrice = Number(bomItem.totalPrice) || 0;
            const qtyPerBuild = Number(bomItem.qtyPerBuild) || 0;
            const costPerBuild = (stock > 0) ? (totalPrice / stock) * qtyPerBuild : 0;
            totalBuildCost += costPerBuild;

            return `
                <tr class="border-b border-slate-700">
                    <td class="px-3 py-2 text-slate-200">${item.fileName}</td>
                    <td class="px-3 py-2 text-slate-400">${item.department}</td>
                    <td class="px-3 py-2 text-slate-400">${item.subcategory}</td>
                    <td class="px-3 py-2"><input type="number" min="0" step="any" value="${stock}" data-bom-key="${encodeURIComponent(item.key)}" data-bom-field="stock" class="bom-input w-24 px-2 py-1 bg-slate-800 border border-slate-600 rounded text-slate-100"></td>
                    <td class="px-3 py-2"><input type="number" min="0" step="any" value="${totalPrice}" data-bom-key="${encodeURIComponent(item.key)}" data-bom-field="totalPrice" class="bom-input w-28 px-2 py-1 bg-slate-800 border border-slate-600 rounded text-slate-100"></td>
                    <td class="px-3 py-2"><input type="number" min="0" step="any" value="${qtyPerBuild}" data-bom-key="${encodeURIComponent(item.key)}" data-bom-field="qtyPerBuild" class="bom-input w-28 px-2 py-1 bg-slate-800 border border-slate-600 rounded text-slate-100"></td>
                    <td class="px-3 py-2 text-emerald-300 font-semibold">${costPerBuild.toFixed(2)}</td>
                </tr>
            `;
        }).join('');

        bomContainer.className = 'grid grid-cols-1 lg:grid-cols-3 gap-6';
        bomContainer.innerHTML = `
            <div class="lg:col-span-2 bg-slate-900 rounded-lg shadow-2xl p-6 border border-slate-700">
                <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <h2 class="text-2xl font-bold text-zinc-100">Prices & BOM</h2>
                    <select id="bom-department-filter" class="px-3 py-2 bg-slate-800 border border-slate-600 rounded text-slate-100">
                        <option value="all" ${departmentFilter === 'all' ? 'selected' : ''}>All departments</option>
                        <option value="Mechanic part" ${departmentFilter === 'Mechanic part' ? 'selected' : ''}>Mechanic part</option>
                        <option value="Electrical part" ${departmentFilter === 'Electrical part' ? 'selected' : ''}>Electrical part</option>
                    </select>
                </div>
                <div class="overflow-x-auto">
                    <table class="w-full text-left text-sm">
                        <thead class="border-b border-slate-600 text-slate-300">
                            <tr>
                                <th class="px-3 py-2">File</th>
                                <th class="px-3 py-2">Department</th>
                                <th class="px-3 py-2">Subdepartment</th>
                                <th class="px-3 py-2">In stock</th>
                                <th class="px-3 py-2">Total price</th>
                                <th class="px-3 py-2">Qty per build</th>
                                <th class="px-3 py-2">Build cost</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${rows || '<tr><td colspan="7" class="px-3 py-4 text-slate-400">No files found in mechanic/electrical departments.</td></tr>'}
                        </tbody>
                    </table>
                </div>
            </div>
            <div class="bg-slate-900 rounded-lg shadow-2xl p-6 border border-slate-700">
                <h3 class="text-xl font-bold text-zinc-100 mb-4">Assembly Cost</h3>
                <p class="text-slate-300 mb-2">Total for one build:</p>
                <p class="text-3xl font-bold text-emerald-300">${totalBuildCost.toFixed(2)}</p>
                <p class="text-slate-400 text-sm mt-3">Formula per part: (total price / in stock) * qty per build</p>
            </div>
        `;

        const filterEl = document.getElementById('bom-department-filter');
        if (filterEl) {
            filterEl.addEventListener('change', () => {
                this.bomDepartmentFilter = filterEl.value;
                this.renderPricesBomPanel(categoryName);
            });
        }

        const inputs = bomContainer.querySelectorAll('.bom-input');
        inputs.forEach(input => {
            input.addEventListener('change', async () => {
                const key = decodeURIComponent(input.getAttribute('data-bom-key') || '');
                const field = input.getAttribute('data-bom-field') || '';
                const value = Number(input.value);

                if (!bomCategory.bomData[key]) {
                    bomCategory.bomData[key] = { stock: 0, totalPrice: 0, qtyPerBuild: 0 };
                }

                bomCategory.bomData[key][field] = Number.isFinite(value) && value >= 0 ? value : 0;
                this.saveCategories();
                await this.synchronizeAllData();
                this.renderPricesBomPanel(categoryName);
            });
        });
    }

    async promptRenameCategory(oldName) {
        const newName = prompt('New department name:', oldName);
        if (!newName || newName.trim() === '' || newName === oldName) {
            return;
        }
        await this.renameCategory(oldName, newName.trim());
        this.renderCategoriesDOM(this.currentUser.roles || []);
        this.renderCategoryPage(newName.trim());
    }

    async promptAddSubcategory(categoryName) {
        const newName = prompt('New subdepartment name:');
        if (!newName || newName.trim() === '') {
            return;
        }
        await this.addSubcategory(categoryName, newName.trim());
    }

    async addSubcategory(categoryName, subcategoryName) {
        const category = this.getCategoryByName(categoryName);
        if (!category) {
            alert('Category not found');
            return;
        }
        if (!Array.isArray(category.subcategories)) {
            category.subcategories = [];
        }
        if (category.subcategories.includes(subcategoryName)) {
            alert('Subdepartment already exists');
            return;
        }
        category.subcategories.push(subcategoryName);
        this.saveCategories();
        await this.synchronizeAllData();
        this.renderCategoryPage(categoryName);
    }

    async renameSubcategory(categoryName, oldName) {
        const category = this.getCategoryByName(categoryName);
        if (!category) {
            alert('Category not found');
            return;
        }
        const newName = prompt('New subdepartment name:', oldName);
        if (!newName || newName.trim() === '' || newName === oldName) {
            return;
        }
        category.subcategories = category.subcategories.map(sub => sub === oldName ? newName.trim() : sub);
        this.saveCategories();
        await this.synchronizeAllData();
        this.renderCategoryPage(categoryName);
    }

    async deleteSubcategory(categoryName, subcategoryName) {
        const category = this.getCategoryByName(categoryName);
        if (!category) {
            alert('Category not found');
            return;
        }
        category.subcategories = category.subcategories.filter(sub => sub !== subcategoryName);
        this.saveCategories();
        await this.synchronizeAllData();
        this.renderCategoryPage(categoryName);
    }

    async renameCategory(oldName, newName) {
        const category = this.getCategoryByName(oldName);
        if (!category) {
            alert('Category not found');
            return;
        }
        category.name = newName;
        this.users = this.users.map(user => ({
            ...user,
            roles: Array.isArray(user.roles) ? user.roles.map(role => role === oldName ? newName : role) : []
        }));
        this.categories = this.categories.map(cat => ({
            ...cat,
            name: cat.name === oldName ? newName : cat.name
        }));
        this.saveUsers();
        this.saveCategories();
        await this.synchronizeAllData();
    }

    async confirmDeleteCategory(categoryName) {
        if (!confirm(`Удалить подразделение «${categoryName}»? Это действие удалит доступ к нему у всех пользователей.`)) {
            return;
        }
        await this.deleteCategory(categoryName);
        this.showSection('user-dashboard-section');
        this.renderCategoriesDOM(this.currentUser.roles || []);
    }

    async deleteCategory(categoryName) {
        this.categories = this.categories.filter(cat => cat.name !== categoryName);
        this.users = this.users.map(user => ({
            ...user,
            roles: Array.isArray(user.roles) ? user.roles.filter(role => role !== categoryName) : []
        }));
        this.saveUsers();
        this.saveCategories();
        await this.synchronizeAllData();
    }

    renderTasksDOM(username, isCEO = false) {
        const tasks = this.renderTasks(username, isCEO);
        const container = document.getElementById('tasks-container');
        const title = document.getElementById('tasks-title');
        title.textContent = isCEO ? 'All Tasks' : 'My Tasks';

        if (tasks.length === 0) {
            container.innerHTML = '<p class="text-slate-400">No tasks assigned.</p>';
        } else {
            container.innerHTML = tasks.map(task => `
                <div class="bg-slate-800 rounded-lg p-4 border border-slate-600 mb-4">
                    <p class="text-slate-100 mb-2">${task.text}</p>
                    <p class="text-slate-400 text-sm">Due: ${task.date}</p>
                    ${isCEO ? `<p class="text-slate-400 text-sm">Assigned to: ${task.assignedTo}</p>` : ''}
                    ${isCEO ? `
                        <div class="mt-4 flex flex-wrap gap-2">
                            <button onclick="editTask(${task.id})" class="bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold py-2 px-3 rounded transition">
                                Edit
                            </button>
                            <button onclick="deleteTask(${task.id})" class="bg-red-600 hover:bg-red-700 text-white text-sm font-semibold py-2 px-3 rounded transition">
                                Delete
                            </button>
                        </div>
                    ` : ''}
                </div>
            `).join('');
        }
    }

    renderWorkersDOM() {
        const tbody = document.getElementById('workers-tbody');
        tbody.innerHTML = this.users.map(user => `
            <tr class="border-slate-700 hover:bg-slate-800 transition">
                <td class="px-4 py-3 text-slate-300">${user.id}</td>
                <td class="px-4 py-3 text-slate-100">${user.name}</td>
                <td class="px-4 py-3 text-slate-100">${user.username}</td>
                <td class="px-4 py-3 text-slate-100">${user.position}</td>
                <td class="px-4 py-3 text-slate-100">${(user.roles || []).join(', ')}</td>
                <td class="px-4 py-3">
                    <button onclick="system.deleteUser(${user.id}); system.renderWorkersDOM();" class="text-red-500 hover:text-red-400 text-sm transition">
                        Delete
                    </button>
                </td>
            </tr>
        `).join('');
    }

    populateUserSelectDOM() {
        const options = this.populateUserSelect();
        const select = document.getElementById('task-assigned-to');
        select.innerHTML = options.map(opt => `<option value="${opt.value}">${opt.label}</option>`).join('');
    }

    openCategory(category) {
        this.renderCategoryPage(category);
    }
    openSubcategory(categoryName, subcategoryName) {
        this.renderSubcategoryPage(categoryName, subcategoryName);
    }

    goBackToDepartment() {
        this.showSection('category-section');
    }

    renderSubcategoryPage(categoryName, subcategoryName) {
        const category = this.getCategoryByName(categoryName);
        if (!category) {
            alert('Category not found');
            return;
        }

        const subcategory = category.subcategories?.find(sub => sub === subcategoryName);
        if (!subcategory) {
            alert('Subcategory not found');
            return;
        }

        document.getElementById('subcategory-name').textContent = `${categoryName} > ${subcategoryName}`;

        if (!category.files) {
            category.files = {};
        }
        if (!category.files[subcategoryName]) {
            category.files[subcategoryName] = [];
        }

        const hasAccess = (this.currentUser.roles || []).includes(categoryName) || (this.currentUser.roles || []).includes('CEO');
        const uploadBtn = document.getElementById('upload-file-btn');
        if (uploadBtn) {
            uploadBtn.style.display = hasAccess ? 'block' : 'none';
        }

        this.renderSubcategoryFiles(categoryName, subcategoryName);
        this.showSection('subcategory-section');
    }

    renderSubcategoryFiles(categoryName, subcategoryName) {
        this.dispose3DViewer();
        this.currentFileContext = null;

        const category = this.getCategoryByName(categoryName);
        const files = (category.files && category.files[subcategoryName]) ? category.files[subcategoryName] : [];
        const filesList = document.getElementById('subcategory-files-list');

        filesList.innerHTML = files.length > 0
            ? files.map((file, index) => `
                <li class="bg-slate-800 rounded-lg p-3 border border-slate-700 mb-2 flex items-center justify-between">
                    <button onclick="system.viewFile('${categoryName}', '${subcategoryName}', ${index})" class="flex-1 text-left text-slate-100 hover:text-blue-400 transition">${file.name}</button>
                    <button onclick="system.downloadFile('${categoryName}', '${subcategoryName}', ${index})" class="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold py-1 px-2 rounded transition ml-2">Download</button>
                    <button onclick="system.deleteFile('${categoryName}', '${subcategoryName}', ${index})" class="bg-red-600 hover:bg-red-700 text-white text-xs font-semibold py-1 px-2 rounded transition ml-2">Delete</button>
                </li>
            `).join('')
            : '<li class="text-slate-400">No files uploaded yet.</li>';

        const viewer = document.getElementById('file-viewer');
        const info = document.getElementById('viewer-info');
        if (viewer) {
            viewer.innerHTML = '<p class="text-slate-400">Select a file to view</p>';
        }
        if (info) {
            info.textContent = '';
        }
    }

    async uploadFile(categoryName, subcategoryName, file) {
        if (!(this.currentUser.roles || []).includes(categoryName) && !(this.currentUser.roles || []).includes('CEO')) {
            alert('You do not have access to upload files in this department.');
            return;
        }

        if (!this.SCRIPT_DATA_URL) {
            alert('Apps Script URL is not configured.');
            return;
        }

        const category = this.getCategoryByName(categoryName);
        if (!category.files) {
            category.files = {};
        }
        if (!category.files[subcategoryName]) {
            category.files[subcategoryName] = [];
        }

        const fileDataUrl = await this.readFileAsDataUrl(file);
        const fileBase64 = String(fileDataUrl).includes(',') ? String(fileDataUrl).split(',')[1] : '';

        const uploadResponse = await this.sendDataToScriptWithResponse({
            action: 'uploadFile',
            fileName: file.name,
            mimeType: file.type || 'application/octet-stream',
            fileBase64,
            categoryName,
            subcategoryName,
            uploadedBy: this.currentUser.username
        });

        if (!uploadResponse || uploadResponse.status !== 'ok' || !uploadResponse.fileId) {
            const errorMessage = uploadResponse && uploadResponse.message
                ? uploadResponse.message
                : 'Google Drive upload failed. Redeploy Apps Script and check permissions.';
            alert(errorMessage);
            console.error('Drive upload failed:', uploadResponse);
            return;
        }

        const fileInfo = {
            name: file.name,
            type: file.type || 'application/octet-stream',
            size: file.size,
            url: fileDataUrl,
            driveUrl: uploadResponse.driveUrl || '',
            downloadUrl: uploadResponse.downloadUrl || '',
            driveFileId: uploadResponse.fileId || '',
            uploadedAt: new Date().toISOString(),
            uploadedBy: this.currentUser.username
        };

        category.files[subcategoryName].push(fileInfo);
        this.saveCategories();
        await this.synchronizeAllData();
        this.renderSubcategoryFiles(categoryName, subcategoryName);
        if (uploadResponse.sharingWarning) {
            alert('File uploaded to Google Drive, but public link sharing is restricted by account policy.');
        } else {
            alert('File uploaded to Google Drive successfully.');
        }
    }

    viewFile(categoryName, subcategoryName, fileIndex) {
        this.dispose3DViewer();

        const category = this.getCategoryByName(categoryName);
        const files = (category.files && category.files[subcategoryName]) ? category.files[subcategoryName] : [];
        const file = files[fileIndex];
        if (!file) {
            return;
        }

        this.currentFileContext = { categoryName, subcategoryName, fileIndex };

        const viewer = document.getElementById('file-viewer');
        const info = document.getElementById('viewer-info');

        if (file.type.startsWith('image/')) {
            viewer.innerHTML = `<img src="${file.url}" alt="${file.name}" class="max-w-full max-h-full object-contain">`;
        } else if (file.type === 'application/pdf') {
            viewer.innerHTML = `<iframe src="${file.url}" class="w-full h-full"></iframe>`;
        } else if (file.name.toLowerCase().endsWith('.stl')) {
            this.renderStlModel(file.url, file.name);
        } else if (file.name.toLowerCase().endsWith('.step') || file.name.toLowerCase().endsWith('.stp')) {
            this.renderStepModel(file.url, file.name);
        } else if (file.name.toLowerCase().endsWith('.sldprt') || file.name.toLowerCase().endsWith('.sldasm')) {
            this.tryRenderCadAsStl(file.url, file.name);
        } else if (this.isKiCadOrPcbTextFile(file.name)) {
            this.renderKiCadTextPreview(file);
        } else {
            viewer.innerHTML = `<div class="text-center text-slate-400">File: ${file.name}<br><small>Type: ${file.type}</small><br><a href="${file.url}" download="${file.name}" class="inline-block mt-3 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold py-2 px-3 rounded transition">Open / Download</a></div>`;
        }

        this.renderFileRemarksPanel(file);
    }

    renderFileRemarksPanel(file) {
        const info = document.getElementById('viewer-info');
        if (!info) {
            return;
        }

        info.innerHTML = `
            <div class="mb-3">Uploaded by ${file.uploadedBy} on ${new Date(file.uploadedAt).toLocaleDateString()}</div>
            <label class="block text-slate-300 text-sm mb-2">Remarks (visible to all users)</label>
            <textarea id="file-remarks-input" rows="4" class="w-full px-3 py-2 bg-slate-800 border border-slate-600 rounded text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500" placeholder="Write remarks for this file..."></textarea>
            <button onclick="system.saveCurrentFileRemarks()" class="mt-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold py-2 px-3 rounded transition">Save Remarks</button>
        `;

        const remarksInput = document.getElementById('file-remarks-input');
        if (remarksInput) {
            remarksInput.value = file.remarks || '';
        }
    }

    async saveCurrentFileRemarks() {
        if (!this.currentFileContext) {
            return;
        }

        const { categoryName, subcategoryName, fileIndex } = this.currentFileContext;
        const remarksInput = document.getElementById('file-remarks-input');
        if (!remarksInput) {
            return;
        }

        const category = this.getCategoryByName(categoryName);
        const files = (category && category.files && category.files[subcategoryName]) ? category.files[subcategoryName] : [];
        const file = files[fileIndex];
        if (!file) {
            return;
        }

        file.remarks = remarksInput.value || '';
        this.saveCategories();
        await this.synchronizeAllData();
        alert('Remarks saved.');
    }

    async deleteFile(categoryName, subcategoryName, fileIndex) {
        if (!confirm('Delete this file?')) {
            return;
        }

        const category = this.getCategoryByName(categoryName);
        if (!category.files || !category.files[subcategoryName]) {
            return;
        }

        category.files[subcategoryName].splice(fileIndex, 1);
        this.saveCategories();
        await this.synchronizeAllData();
        this.renderSubcategoryFiles(categoryName, subcategoryName);
    }

    isKiCadOrPcbTextFile(fileName) {
        const lower = String(fileName || '').toLowerCase();
        return lower.endsWith('.kicad_pcb')
            || lower.endsWith('.kicad_sch')
            || lower.endsWith('.kicad_pro')
            || lower.endsWith('.kicad_mod')
            || lower.endsWith('.net')
            || lower.endsWith('.gbr')
            || lower.endsWith('.drl');
    }

    renderKiCadTextPreview(file) {
        const viewer = document.getElementById('file-viewer');
        if (!viewer) {
            return;
        }

        const text = this.readTextFromDataUrl(file.url);
        if (!text) {
            viewer.innerHTML = `<div class="text-center text-slate-400">${file.name}<br><small>Preview is unavailable for this file.</small><br><a href="${file.downloadUrl || file.driveUrl || file.url}" download="${file.name}" class="inline-block mt-3 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold py-2 px-3 rounded transition">Open / Download source file</a></div>`;
            return;
        }

        const lines = text.split(/\r?\n/).slice(0, 220).join('\n');
        const escaped = lines
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');

        viewer.innerHTML = `
            <div class="w-full h-full p-3 overflow-auto text-left">
                <div class="mb-2 text-slate-300 text-sm">KiCad/PCB text preview: ${file.name}</div>
                <pre class="text-xs leading-5 text-slate-200 whitespace-pre-wrap break-words">${escaped}</pre>
            </div>
        `;
    }

    downloadFile(categoryName, subcategoryName, fileIndex) {
        const category = this.getCategoryByName(categoryName);
        const files = (category.files && category.files[subcategoryName]) ? category.files[subcategoryName] : [];
        const file = files[fileIndex];
        if (!file) {
            return;
        }

        const directUrl = file.downloadUrl || file.driveUrl || file.url;
        if (!directUrl) {
            return;
        }

        const link = document.createElement('a');
        link.href = directUrl;
        link.download = file.name || 'download';
        link.target = '_blank';
        link.rel = 'noopener';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    dispose3DViewer() {
        if (!this.active3DViewer) {
            return;
        }

        if (this.active3DViewer.animationId) {
            cancelAnimationFrame(this.active3DViewer.animationId);
        }
        if (this.active3DViewer.controls && this.active3DViewer.controls.dispose) {
            this.active3DViewer.controls.dispose();
        }
        if (this.active3DViewer.renderer) {
            this.active3DViewer.renderer.dispose();
        }
        this.active3DViewer = null;
    }

    createViewerScene() {
        const viewer = document.getElementById('file-viewer');
        if (!viewer) {
            return null;
        }

        viewer.innerHTML = '';
        const width = viewer.clientWidth || 800;
        const height = viewer.clientHeight || 500;

        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x0f172a);

        const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 2000);
        const renderer = new THREE.WebGLRenderer({ antialias: true });
        renderer.setPixelRatio(window.devicePixelRatio || 1);
        renderer.setSize(width, height);
        viewer.appendChild(renderer.domElement);

        const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
        const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
        directionalLight.position.set(8, 12, 10);
        scene.add(ambientLight);
        scene.add(directionalLight);
        scene.add(new THREE.GridHelper(200, 40, 0x334155, 0x1e293b));

        const controls = new THREE.OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;

        return { viewer, scene, camera, renderer, controls };
    }

    async renderStlModel(fileUrl, fileName) {
        const viewer = document.getElementById('file-viewer');
        if (!viewer) {
            return;
        }

        if (!window.THREE || !THREE.STLLoader || !THREE.OrbitControls) {
            viewer.innerHTML = `<div class="text-center text-slate-400">${fileName}<br><small>3D libraries failed to load.</small></div>`;
            return;
        }

        const viewerContext = this.createViewerScene();
        if (!viewerContext) {
            return;
        }
        const { scene, camera, renderer, controls } = viewerContext;

        try {
            const buffer = await this.getArrayBufferFromUrl(fileUrl);
            const loader = new THREE.STLLoader();
            const geometry = loader.parse(buffer);
            this.renderGeometryInViewer(geometry, scene, camera, controls, renderer);
        } catch (error) {
            viewer.innerHTML = `<div class="text-center text-slate-400">${fileName}<br><small>Failed to render STL model.</small><br><small>${String(error.message || error)}</small></div>`;
        }
    }

    async renderStepModel(fileUrl, fileName) {
        const viewer = document.getElementById('file-viewer');
        if (!viewer) {
            return;
        }

        if (!window.THREE || !THREE.OrbitControls || typeof window.occtimportjs !== 'function') {
            this.tryRenderCadAsStl(fileUrl, fileName);
            return;
        }

        try {
            if (!this.occtPromise) {
                this.occtPromise = window.occtimportjs();
            }
            const occt = await this.occtPromise;
            const buffer = await this.getArrayBufferFromUrl(fileUrl);
            const result = occt.ReadStepFile(new Uint8Array(buffer), null);

            if (!result || !result.success || !Array.isArray(result.meshes) || result.meshes.length === 0) {
                throw new Error('No meshes in STEP');
            }

            const viewerContext = this.createViewerScene();
            if (!viewerContext) {
                return;
            }
            const { scene, camera, renderer, controls } = viewerContext;

            result.meshes.forEach((meshData) => {
                const geometry = new THREE.BufferGeometry();
                const positions = (meshData.attributes && meshData.attributes.position && meshData.attributes.position.array) || [];
                if (!positions || positions.length === 0) {
                    return;
                }

                geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));

                const normals = meshData.attributes && meshData.attributes.normal ? meshData.attributes.normal.array : null;
                if (normals && normals.length === positions.length) {
                    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
                } else {
                    geometry.computeVertexNormals();
                }

                const indexArray = meshData.index ? meshData.index.array : null;
                if (indexArray && indexArray.length > 0) {
                    const flatIndex = Array.isArray(indexArray[0]) ? indexArray.flat() : indexArray;
                    geometry.setIndex(flatIndex);
                }

                geometry.computeBoundingBox();
                geometry.computeBoundingSphere();

                const color = Array.isArray(meshData.color)
                    ? new THREE.Color((meshData.color[0] || 200) / 255, (meshData.color[1] || 200) / 255, (meshData.color[2] || 200) / 255)
                    : new THREE.Color(0x38bdf8);

                const material = new THREE.MeshStandardMaterial({ color, metalness: 0.1, roughness: 0.5 });
                const mesh = new THREE.Mesh(geometry, material);
                scene.add(mesh);
            });

            const box = new THREE.Box3().setFromObject(scene);
            const center = box.getCenter(new THREE.Vector3());
            const size = box.getSize(new THREE.Vector3()).length() || 100;
            scene.position.set(-center.x, -center.y, -center.z);
            camera.position.set(size * 1.2, size * 0.8, size * 1.2);
            controls.target.set(0, 0, 0);
            controls.update();

            const animate = () => {
                controls.update();
                renderer.render(scene, camera);
                this.active3DViewer.animationId = requestAnimationFrame(animate);
            };

            this.active3DViewer = { renderer, controls, animationId: null };
            animate();
        } catch (error) {
            this.tryRenderCadAsStl(fileUrl, fileName);
        }
    }

    async tryRenderCadAsStl(fileUrl, fileName) {
        const viewer = document.getElementById('file-viewer');
        if (!viewer) {
            return;
        }

        if (!window.THREE || !THREE.STLLoader || !THREE.OrbitControls) {
            viewer.innerHTML = `<div class="text-center text-slate-400">${fileName}<br><small>3D libraries failed to load.</small></div>`;
            return;
        }

        try {
            const buffer = await this.getArrayBufferFromUrl(fileUrl);
            const loader = new THREE.STLLoader();
            const geometry = loader.parse(buffer);
            if (!geometry || !geometry.attributes || !geometry.attributes.position || geometry.attributes.position.count === 0) {
                throw new Error('No geometry');
            }

            viewer.innerHTML = '';
            const width = viewer.clientWidth || 800;
            const height = viewer.clientHeight || 500;
            const scene = new THREE.Scene();
            scene.background = new THREE.Color(0x0f172a);
            const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 2000);
            const renderer = new THREE.WebGLRenderer({ antialias: true });
            renderer.setPixelRatio(window.devicePixelRatio || 1);
            renderer.setSize(width, height);
            viewer.appendChild(renderer.domElement);

            const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
            const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
            directionalLight.position.set(8, 12, 10);
            scene.add(ambientLight);
            scene.add(directionalLight);
            scene.add(new THREE.GridHelper(200, 40, 0x334155, 0x1e293b));

            const controls = new THREE.OrbitControls(camera, renderer.domElement);
            controls.enableDamping = true;
            this.renderGeometryInViewer(geometry, scene, camera, controls, renderer);
        } catch (error) {
            viewer.innerHTML = `<div class="text-center text-slate-400">CAD model: ${fileName}<br><small>STEP/SolidWorks preview is not supported directly in browser.</small><br><small>Use STL for web 3D preview.</small><br><a href="${fileUrl}" download="${fileName}" class="inline-block mt-3 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold py-2 px-3 rounded transition">Open / Download source file</a></div>`;
        }
    }

    readFileAsDataUrl(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(new Error('Failed to read file'));
            reader.readAsDataURL(file);
        });
    }

    readTextFromDataUrl(dataUrl) {
        if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) {
            return '';
        }
        const parts = dataUrl.split(',');
        if (parts.length < 2) {
            return '';
        }
        try {
            const header = parts[0];
            const body = parts.slice(1).join(',');
            if (header.includes(';base64')) {
                return atob(body);
            }
            return decodeURIComponent(body);
        } catch (error) {
            return '';
        }
    }

    async getArrayBufferFromUrl(fileUrl) {
        if (typeof fileUrl === 'string' && fileUrl.startsWith('data:')) {
            const base64Part = fileUrl.split(',')[1] || '';
            const binaryString = atob(base64Part);
            const bytes = new Uint8Array(binaryString.length);
            for (let i = 0; i < binaryString.length; i += 1) {
                bytes[i] = binaryString.charCodeAt(i);
            }
            return bytes.buffer;
        }

        const response = await fetch(fileUrl);
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }
        return response.arrayBuffer();
    }

    renderGeometryInViewer(geometry, scene, camera, controls, renderer) {
        geometry.computeVertexNormals();
        geometry.computeBoundingBox();
        geometry.computeBoundingSphere();

        const material = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.1, roughness: 0.5 });
        const mesh = new THREE.Mesh(geometry, material);

        const center = geometry.boundingBox.getCenter(new THREE.Vector3());
        mesh.position.set(-center.x, -center.y, -center.z);
        scene.add(mesh);

        const radius = geometry.boundingSphere ? geometry.boundingSphere.radius : 50;
        camera.position.set(radius * 2.2, radius * 1.6, radius * 2.2);
        controls.target.set(0, 0, 0);
        controls.update();

        const animate = () => {
            controls.update();
            renderer.render(scene, camera);
            this.active3DViewer.animationId = requestAnimationFrame(animate);
        };

        this.active3DViewer = { renderer, controls, animationId: null };
        animate();
    }

}

// Initialize the system
const system = new ProductionSystem();

// Event listeners (to be called from HTML)
function login() {
    const username = document.getElementById('username-input').value.trim();
    if (system.login(username)) {
        const user = system.currentUser;
        system.fillSidebar(user);
        system.renderCategoriesDOM(user.roles || []);
        system.renderTasksDOM(user.username, (user.roles || []).includes('CEO'));
        if ((user.roles || []).includes('CEO')) {
            document.getElementById('ceo-task-form').classList.remove('hidden');
        } else {
            document.getElementById('ceo-task-form').classList.add('hidden');
        }
        document.getElementById('login-error').classList.add('hidden');
        system.showSection('user-dashboard-section');
    } else {
        document.getElementById('login-error').textContent = 'Invalid username';
        document.getElementById('login-error').classList.remove('hidden');
    }
}

function logout() {
    system.logout();
    document.getElementById('username-input').value = '';
    system.showSection('login-section');
}

async function addWorker() {
    const name = document.getElementById('worker-name').value.trim();
    const username = document.getElementById('worker-username').value.trim();
    const position = document.getElementById('worker-position').value.trim();
    const roles = Array.from(document.querySelectorAll('.worker-role:checked')).map(cb => cb.value);

    if (!name || !username || !position || roles.length === 0) {
        alert('All fields are required, including at least one role');
        return;
    }

    try {
        await system.addUser(name, username, position, roles);
        system.renderWorkersDOM();
        document.getElementById('add-worker-form').reset();
        alert('Worker added successfully');
    } catch (error) {
        alert(error.message);
    }
}

async function addTask() {
    const assignedTo = document.getElementById('task-assigned-to').value;
    const text = document.getElementById('task-text').value.trim();
    const date = document.getElementById('task-date').value;

    if (!assignedTo || !text || !date) {
        alert('All fields are required');
        return;
    }

    await system.addTask(assignedTo, text, date);
    const currentUser = system.currentUser.username;
    const isCEO = (system.currentUser.roles || []).includes('CEO');
    system.renderTasksDOM(currentUser, isCEO);
    document.getElementById('add-task-form').reset();
    alert('Task added successfully');
}

async function editTask(id) {
    const taskId = Number(id);
    const task = system.tasks.find(t => t.id === taskId);
    if (!task) {
        alert('Task not found');
        return;
    }

    const newText = prompt('Enter new task description:', task.text);
    if (newText === null) {
        return;
    }

    const newDate = prompt('Enter new due date (YYYY-MM-DD):', task.date);
    if (newDate === null) {
        return;
    }

    const assignedTo = prompt('Assign to username:', task.assignedTo);
    if (assignedTo === null) {
        return;
    }

    try {
        await system.updateTask(taskId, {
            text: newText.trim() || task.text,
            date: newDate.trim() || task.date,
            assignedTo: assignedTo.trim() || task.assignedTo
        });
        const currentUser = system.currentUser.username;
        const isCEO = (system.currentUser.roles || []).includes('CEO');
        system.renderTasksDOM(currentUser, isCEO);
        alert('Task updated successfully');
    } catch (error) {
        alert(error.message);
    }
}

async function deleteTask(id) {
    if (!confirm('Удалить эту задачу?')) {
        return;
    }

    const success = await system.deleteTask(id);
    const currentUser = system.currentUser.username;
    const isCEO = (system.currentUser.roles || []).includes('CEO');
    system.renderTasksDOM(currentUser, isCEO);

    if (success) {
        alert('Task deleted successfully');
    } else {
        alert('Task deleted locally, but sync failed.');
    }
}

function adminAccess() {
    const password = prompt('Enter admin password:');
    if (password === system.ADMIN_PASSWORD) {
        system.renderWorkersDOM();
        system.showSection('admin-section');
    } else if (password !== null) {
        alert('Invalid password');
    }
}

async function syncAll() {
    const success = await system.synchronizeAllData();
    if (success) {
        alert('Данные успешно отправлены в Apps Script.');
    } else {
        alert('Не удалось отправить данные в Apps Script.');
    }
}

// Export for use in other files if needed
// export { ProductionSystem };