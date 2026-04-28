// Game State Management
const GameState = {
    MENU: 'menu',
    PLAYING: 'playing',
    PAUSED: 'paused',
    GAME_OVER: 'gameover'
};

// Game Configuration
const Config = {
    CANVAS_WIDTH: 1200,
    CANVAS_HEIGHT: 700,
    PLAYER_SPEED: 5,
    FUEL_CONSUMPTION: 0.03,
    DAY_DURATION: 300, // seconds
    MAX_ORDERS: 5,
    GAS_STATION_REFILL: 100
};

// Career Stats (persisted)
let careerStats = JSON.parse(localStorage.getItem('deliveryStats')) || {
    totalDeliveries: 0,
    successfulDeliveries: 0,
    lateDeliveries: 0,
    totalEarnings: 0,
    totalRatings: 0,
    ratingCount: 0,
    totalDistance: 0
};

// Game Variables
let currentState = GameState.MENU;
let canvas, ctx;
let player = { x: 100, y: 350, width: 60, height: 30, angle: 0 };
let keys = {};
let orders = [];
let activeOrder = null;
let money = 50;
let fuel = 100;
let rating = 5.0;
let gameTime = 0;
let dayStartTime = 0;
let deliveriesToday = 0;
let onTimeToday = 0;
let earningsToday = 0;
let gasStations = [];
let buildings = [];
let roads = [];
let totalDistanceToday = 0;
let lastPlayerPos = { x: 100, y: 350 };

// DOM Elements
let elements = {};

// Initialize the game
function init() {
    canvas = document.getElementById('game-canvas');
    ctx = canvas.getContext('2d');
    
    // Set canvas size
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    
    // Cache DOM elements
    cacheElements();
    
    // Setup event listeners
    setupEventListeners();
    
    // Generate map
    generateMap();
    
    // Start game loop
    requestAnimationFrame(gameLoop);
}

function resizeCanvas() {
    const gameScreen = document.getElementById('game-screen');
    canvas.width = gameScreen.clientWidth;
    canvas.height = gameScreen.clientHeight - 80; // Account for HUD
}

function cacheElements() {
    elements = {
        screens: {
            mainMenu: document.getElementById('main-menu'),
            tutorial: document.getElementById('tutorial-screen'),
            stats: document.getElementById('stats-screen'),
            game: document.getElementById('game-screen'),
            gameOver: document.getElementById('game-over-screen')
        },
        buttons: {
            start: document.getElementById('start-btn'),
            tutorial: document.getElementById('tutorial-btn'),
            stats: document.getElementById('stats-btn'),
            backFromTutorial: document.getElementById('back-from-tutorial'),
            backFromStats: document.getElementById('back-from-stats'),
            resetStats: document.getElementById('reset-stats'),
            resume: document.getElementById('resume-btn'),
            quit: document.getElementById('quit-btn'),
            nextDay: document.getElementById('next-day-btn'),
            menuFromGameOver: document.getElementById('menu-from-gameover')
        },
        hud: {
            money: document.getElementById('money-display'),
            rating: document.getElementById('rating-display'),
            ordersCompleted: document.getElementById('orders-completed'),
            fuelLevel: document.getElementById('fuel-level'),
            timer: document.getElementById('current-timer')
        },
        panels: {
            ordersList: document.getElementById('orders-list'),
            deliveryInfo: document.getElementById('delivery-info'),
            deliveryProgress: document.getElementById('delivery-progress'),
            notifications: document.getElementById('notifications')
        },
        stats: {
            totalDeliveries: document.getElementById('total-deliveries'),
            successfulDeliveries: document.getElementById('successful-deliveries'),
            lateDeliveries: document.getElementById('late-deliveries'),
            totalEarnings: document.getElementById('total-earnings'),
            averageRating: document.getElementById('average-rating'),
            totalDistance: document.getElementById('total-distance')
        },
        daySummary: {
            deliveries: document.getElementById('day-deliveries'),
            ontime: document.getElementById('day-ontime'),
            earnings: document.getElementById('day-earnings'),
            rating: document.getElementById('day-rating')
        },
        pauseMenu: document.getElementById('pause-menu')
    };
}

function setupEventListeners() {
    // Menu buttons
    elements.buttons.start.addEventListener('click', startGame);
    elements.buttons.tutorial.addEventListener('click', () => showScreen('tutorial'));
    elements.buttons.stats.addEventListener('click', showStats);
    elements.buttons.backFromTutorial.addEventListener('click', () => showScreen('mainMenu'));
    elements.buttons.backFromStats.addEventListener('click', () => showScreen('mainMenu'));
    elements.buttons.resetStats.addEventListener('click', resetCareerStats);
    
    // Game buttons
    elements.buttons.resume.addEventListener('click', resumeGame);
    elements.buttons.quit.addEventListener('click', quitToMenu);
    elements.buttons.nextDay.addEventListener('click', startNextDay);
    elements.buttons.menuFromGameOver.addEventListener('click', quitToMenu);
    
    // Keyboard controls
    document.addEventListener('keydown', (e) => {
        keys[e.key.toLowerCase()] = true;
        if (e.key === 'Escape' && currentState === GameState.PLAYING) {
            pauseGame();
        } else if (e.key === 'Escape' && currentState === GameState.PAUSED) {
            resumeGame();
        }
    });
    
    document.addEventListener('keyup', (e) => {
        keys[e.key.toLowerCase()] = false;
    });
}

function showScreen(screenName) {
    // Hide all screens
    Object.values(elements.screens).forEach(screen => {
        screen.classList.remove('active');
    });
    
    // Show requested screen
    elements.screens[screenName].classList.add('active');
    
    // Update state
    if (screenName === 'game') {
        currentState = GameState.PLAYING;
    } else if (screenName === 'mainMenu') {
        currentState = GameState.MENU;
    }
}

function showStats() {
    updateStatsDisplay();
    showScreen('stats');
}

function updateStatsDisplay() {
    elements.stats.totalDeliveries.textContent = careerStats.totalDeliveries;
    elements.stats.successfulDeliveries.textContent = careerStats.successfulDeliveries;
    elements.stats.lateDeliveries.textContent = careerStats.lateDeliveries;
    elements.stats.totalEarnings.textContent = `$${careerStats.totalEarnings}`;
    
    const avgRating = careerStats.ratingCount > 0 
        ? (careerStats.totalRatings / careerStats.ratingCount).toFixed(1)
        : 0.0;
    elements.stats.averageRating.textContent = avgRating;
    elements.stats.totalDistance.textContent = `${Math.round(careerStats.totalDistance)} km`;
}

function resetCareerStats() {
    if (confirm('Are you sure you want to reset all career stats?')) {
        careerStats = {
            totalDeliveries: 0,
            successfulDeliveries: 0,
            lateDeliveries: 0,
            totalEarnings: 0,
            totalRatings: 0,
            ratingCount: 0,
            totalDistance: 0
        };
        localStorage.setItem('deliveryStats', JSON.stringify(careerStats));
        updateStatsDisplay();
        showNotification('Stats reset successfully!', 'success');
    }
}

function generateMap() {
    // Create roads
    roads = [
        { x: 0, y: 200, width: canvas.width, height: 40 },
        { x: 0, y: 500, width: canvas.width, height: 40 },
        { x: 300, y: 0, width: 40, height: canvas.height },
        { x: 700, y: 0, width: 40, height: canvas.height },
        { x: 1000, y: 0, width: 40, height: canvas.height }
    ];
    
    // Create gas stations
    gasStations = [
        { x: 150, y: 220, width: 80, height: 60, name: 'Gas Station 1' },
        { x: 500, y: 520, width: 80, height: 60, name: 'Gas Station 2' },
        { x: 900, y: 220, width: 80, height: 60, name: 'Gas Station 3' }
    ];
    
    // Create buildings (delivery locations)
    buildings = [];
    for (let i = 0; i < 15; i++) {
        buildings.push({
            x: Math.random() * (canvas.width - 100) + 50,
            y: Math.random() * (canvas.height - 100) + 50,
            width: 60,
            height: 60,
            type: ['house', 'apartment', 'office', 'store'][Math.floor(Math.random() * 4)]
        });
    }
}

function startGame() {
    // Reset game state
    player = { x: 100, y: 350, width: 60, height: 30, angle: 0 };
    money = 50;
    fuel = 100;
    rating = 5.0;
    orders = [];
    activeOrder = null;
    deliveriesToday = 0;
    onTimeToday = 0;
    earningsToday = 0;
    totalDistanceToday = 0;
    lastPlayerPos = { x: player.x, y: player.y };
    
    dayStartTime = Date.now();
    gameTime = Config.DAY_DURATION;
    
    generateMap();
    spawnOrder();
    updateHUD();
    
    showScreen('game');
    showNotification('Day started! Accept your first order.', 'success');
}

function startNextDay() {
    startGame();
}

function spawnOrder() {
    if (orders.length >= Config.MAX_ORDERS) return;
    
    const pickupBuilding = buildings[Math.floor(Math.random() * buildings.length)];
    let dropoffBuilding;
    do {
        dropoffBuilding = buildings[Math.floor(Math.random() * buildings.length)];
    } while (dropoffBuilding === pickupBuilding);
    
    const distance = Math.sqrt(
        Math.pow(dropoffBuilding.x - pickupBuilding.x, 2) + 
        Math.pow(dropoffBuilding.y - pickupBuilding.y, 2)
    );
    
    const baseReward = Math.round(distance / 20);
    const timeLimit = Math.max(60, Math.round(distance / 3));
    
    const order = {
        id: Date.now() + Math.random(),
        pickup: pickupBuilding,
        dropoff: dropoffBuilding,
        reward: baseReward + Math.floor(Math.random() * 10),
        timeLimit: timeLimit,
        timeRemaining: timeLimit,
        status: 'available', // available, accepted, completed
        type: ['Food', 'Package', 'Documents', 'Groceries'][Math.floor(Math.random() * 4)]
    };
    
    orders.push(order);
    renderOrdersList();
}

function acceptOrder(orderId) {
    if (activeOrder) {
        showNotification('Already have an active delivery!', 'error');
        return;
    }
    
    const order = orders.find(o => o.id === orderId);
    if (order && order.status === 'available') {
        order.status = 'accepted';
        activeOrder = order;
        renderOrdersList();
        updateDeliveryInfo();
        showNotification(`Accepted ${order.type} delivery!`, 'success');
    }
}

function updateDeliveryInfo() {
    if (!activeOrder) {
        elements.panels.deliveryInfo.innerHTML = 'No active delivery';
        elements.panels.deliveryProgress.innerHTML = '';
        return;
    }
    
    const distance = Math.sqrt(
        Math.pow(activeOrder.dropoff.x - player.x, 2) + 
        Math.pow(activeOrder.dropoff.y - player.y, 2)
    );
    
    const progress = Math.min(100, Math.max(0, 100 - (distance / 10)));
    
    elements.panels.deliveryInfo.innerHTML = `
        <strong>${activeOrder.type} Delivery</strong><br>
        Reward: $${activeOrder.reward}<br>
        Time: ${formatTime(activeOrder.timeRemaining)}<br>
        Distance: ${Math.round(distance / 10)}m
    `;
    
    elements.panels.deliveryProgress.innerHTML = `
        <div class="progress-fill" style="width: ${progress}%"></div>
    `;
}

function renderOrdersList() {
    elements.panels.ordersList.innerHTML = '';
    
    orders.forEach(order => {
        const card = document.createElement('div');
        card.className = `order-card ${order.status}`;
        card.innerHTML = `
            <strong>${order.type} Delivery</strong>
            <div class="order-info">
                Reward: $${order.reward}<br>
                Time: ${formatTime(order.timeRemaining)}<br>
                Status: ${order.status.charAt(0).toUpperCase() + order.status.slice(1)}
            </div>
        `;
        
        if (order.status === 'available') {
            card.addEventListener('click', () => acceptOrder(order.id));
        }
        
        elements.panels.ordersList.appendChild(card);
    });
}

function updateHUD() {
    elements.hud.money.textContent = `$${money}`;
    elements.hud.rating.textContent = rating.toFixed(1);
    elements.hud.ordersCompleted.textContent = `${deliveriesToday}/∞`;
    elements.hud.fuelLevel.style.width = `${fuel}%`;
    elements.hud.fuelLevel.className = fuel < 20 ? 'fuel-fill low' : 'fuel-fill';
    elements.hud.timer.textContent = formatTime(gameTime);
}

function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    
    elements.panels.notifications.appendChild(notification);
    
    setTimeout(() => {
        notification.remove();
    }, 3000);
}

function pauseGame() {
    currentState = GameState.PAUSED;
    elements.pauseMenu.classList.add('active');
}

function resumeGame() {
    currentState = GameState.PLAYING;
    elements.pauseMenu.classList.remove('active');
}

function quitToMenu() {
    saveCareerStats();
    showScreen('mainMenu');
    elements.pauseMenu.classList.remove('active');
}

function saveCareerStats() {
    localStorage.setItem('deliveryStats', JSON.stringify(careerStats));
}

function endDay() {
    currentState = GameState.GAME_OVER;
    
    const onTimeRate = deliveriesToday > 0 
        ? Math.round((onTimeToday / deliveriesToday) * 100) 
        : 0;
    
    elements.daySummary.deliveries.textContent = deliveriesToday;
    elements.daySummary.ontime.textContent = `${onTimeRate}%`;
    elements.daySummary.earnings.textContent = `$${earningsToday}`;
    
    const ratingChange = ((onTimeRate - 50) / 100).toFixed(1);
    elements.daySummary.rating.textContent = ratingChange > 0 ? `+${ratingChange}` : ratingChange;
    
    showScreen('gameOver');
}

function gameLoop() {
    if (currentState === GameState.PLAYING) {
        update();
        render();
    }
    
    requestAnimationFrame(gameLoop);
}

function update() {
    const deltaTime = 1/60;
    
    // Update game timer
    gameTime -= deltaTime;
    if (gameTime <= 0) {
        endDay();
        return;
    }
    
    // Update order timers
    orders.forEach(order => {
        if (order.status === 'accepted') {
            order.timeRemaining -= deltaTime;
            if (order.timeRemaining <= 0) {
                completeOrder(false); // Late delivery
            }
        } else if (order.status === 'available') {
            order.timeRemaining -= deltaTime;
            if (order.timeRemaining <= 0) {
                orders = orders.filter(o => o.id !== order.id);
                renderOrdersList();
            }
        }
    });
    
    // Player movement
    const prevX = player.x;
    const prevY = player.y;
    
    if (keys['arrowup'] || keys['w']) player.y -= Config.PLAYER_SPEED;
    if (keys['arrowdown'] || keys['s']) player.y += Config.PLAYER_SPEED;
    if (keys['arrowleft'] || keys['a']) player.x -= Config.PLAYER_SPEED;
    if (keys['arrowright'] || keys['d']) player.x += Config.PLAYER_SPEED;
    
    // Keep player in bounds
    player.x = Math.max(0, Math.min(canvas.width - player.width, player.x));
    player.y = Math.max(0, Math.min(canvas.height - player.height, player.y));
    
    // Calculate distance traveled
    const dist = Math.sqrt(Math.pow(player.x - prevX, 2) + Math.pow(player.y - prevY, 2));
    totalDistanceToday += dist;
    
    // Fuel consumption
    if (keys['arrowup'] || keys['w'] || keys['arrowdown'] || keys['s'] || 
        keys['arrowleft'] || keys['a'] || keys['arrowright'] || keys['d']) {
        fuel -= Config.FUEL_CONSUMPTION;
        if (fuel <= 0) {
            fuel = 0;
            showNotification('Out of fuel! Find a gas station.', 'error');
        }
    }
    
    // Check gas station collision
    gasStations.forEach(station => {
        if (checkCollision(player, station)) {
            fuel = Math.min(100, fuel + Config.GAS_STATION_REFILL * deltaTime);
        }
    });
    
    // Check delivery completion
    if (activeOrder) {
        const distance = Math.sqrt(
            Math.pow(activeOrder.dropoff.x - player.x, 2) + 
            Math.pow(activeOrder.dropoff.y - player.y, 2)
        );
        
        if (distance < 50) {
            completeOrder(true);
        }
        
        updateDeliveryInfo();
    }
    
    // Spawn new orders
    if (orders.filter(o => o.status === 'available').length < 2 && Math.random() < 0.01) {
        spawnOrder();
    }
    
    // Update HUD
    updateHUD();
    
    // Update last position
    lastPlayerPos = { x: player.x, y: player.y };
}

function checkCollision(rect1, rect2) {
    return rect1.x < rect2.x + rect2.width &&
           rect1.x + rect1.width > rect2.x &&
           rect1.y < rect2.y + rect2.height &&
           rect1.y + rect1.height > rect2.y;
}

function completeOrder(success) {
    if (!activeOrder) return;
    
    deliveriesToday++;
    careerStats.totalDeliveries++;
    
    if (success) {
        money += activeOrder.reward;
        earningsToday += activeOrder.reward;
        careerStats.successfulDeliveries++;
        careerStats.totalEarnings += activeOrder.reward;
        onTimeToday++;
        
        const ratingGain = Math.min(0.2, (activeOrder.timeRemaining / activeOrder.timeLimit) * 0.2);
        rating = Math.min(5.0, rating + ratingGain);
        careerStats.totalRatings += ratingGain;
        careerStats.ratingCount++;
        
        showNotification(`Delivery complete! Earned $${activeOrder.reward}`, 'success');
    } else {
        rating = Math.max(1.0, rating - 0.3);
        careerStats.lateDeliveries++;
        careerStats.totalRatings -= 0.3;
        careerStats.ratingCount++;
        showNotification('Delivery late! Rating decreased.', 'error');
    }
    
    // Remove completed order
    orders = orders.filter(o => o.id !== activeOrder.id);
    activeOrder = null;
    
    renderOrdersList();
    updateDeliveryInfo();
}

function render() {
    // Clear canvas
    ctx.fillStyle = '#2c3e50';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Draw roads
    ctx.fillStyle = '#34495e';
    roads.forEach(road => {
        ctx.fillRect(road.x, road.y, road.width, road.height);
        
        // Road markings
        ctx.strokeStyle = '#fff';
        ctx.setLineDash([20, 20]);
        ctx.lineWidth = 2;
        if (road.width > road.height) {
            ctx.beginPath();
            ctx.moveTo(road.x, road.y + road.height/2);
            ctx.lineTo(road.x + road.width, road.y + road.height/2);
            ctx.stroke();
        } else {
            ctx.beginPath();
            ctx.moveTo(road.x + road.width/2, road.y);
            ctx.lineTo(road.x + road.width/2, road.y + road.height);
            ctx.stroke();
        }
    });
    ctx.setLineDash([]);
    
    // Draw buildings
    buildings.forEach(building => {
        const colors = {
            house: '#e74c3c',
            apartment: '#3498db',
            office: '#9b59b6',
            store: '#2ecc71'
        };
        
        ctx.fillStyle = colors[building.type];
        ctx.fillRect(building.x, building.y, building.width, building.height);
        
        // Building label
        ctx.fillStyle = '#fff';
        ctx.font = '12px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(building.type, building.x + building.width/2, building.y - 5);
    });
    
    // Draw gas stations
    gasStations.forEach(station => {
        ctx.fillStyle = '#f39c12';
        ctx.fillRect(station.x, station.y, station.width, station.height);
        
        // Gas pump icon
        ctx.fillStyle = '#fff';
        ctx.font = '20px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('⛽', station.x + station.width/2, station.y + station.height/2 + 7);
    });
    
    // Draw order markers
    orders.forEach(order => {
        if (order.status === 'available') {
            ctx.fillStyle = '#27ae60';
            ctx.beginPath();
            ctx.arc(order.pickup.x + order.pickup.width/2, order.pickup.y + order.pickup.height/2, 15, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.fillStyle = '#fff';
            ctx.font = 'bold 14px Arial';
            ctx.textAlign = 'center';
            ctx.fillText('$', order.pickup.x + order.pickup.width/2, order.pickup.y + order.pickup.height/2 + 5);
        }
    });
    
    // Draw active order destination
    if (activeOrder) {
        ctx.fillStyle = '#e74c3c';
        ctx.beginPath();
        ctx.arc(activeOrder.dropoff.x + activeOrder.dropoff.width/2, activeOrder.dropoff.y + activeOrder.dropoff.height/2, 20, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 16px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('🎯', activeOrder.dropoff.x + activeOrder.dropoff.width/2, activeOrder.dropoff.y + activeOrder.dropoff.height/2 + 6);
    }
    
    // Draw player (delivery truck)
    ctx.save();
    ctx.translate(player.x + player.width/2, player.y + player.height/2);
    
    // Truck body
    ctx.fillStyle = '#3498db';
    ctx.fillRect(-player.width/2, -player.height/2, player.width, player.height);
    
    // Truck cabin
    ctx.fillStyle = '#2980b9';
    ctx.fillRect(player.width/4, -player.height/2 + 5, player.width/4, player.height - 10);
    
    // Wheels
    ctx.fillStyle = '#2c3e50';
    ctx.fillRect(-player.width/2 + 5, -player.height/2 - 5, 15, 8);
    ctx.fillRect(player.width/2 - 20, -player.height/2 - 5, 15, 8);
    ctx.fillRect(-player.width/2 + 5, player.height/2 - 3, 15, 8);
    ctx.fillRect(player.width/2 - 20, player.height/2 - 3, 15, 8);
    
    ctx.restore();
    
    // Draw minimap hint
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.fillRect(canvas.width - 150, canvas.height - 150, 140, 140);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.strokeRect(canvas.width - 150, canvas.height - 150, 140, 140);
}

// Start the game when page loads
window.addEventListener('load', init);
