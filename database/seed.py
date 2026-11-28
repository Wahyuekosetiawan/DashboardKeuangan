from database.models import db, Category, Transaction, SavingGoal, SavingDeposit, Budget, AppSettings
from datetime import date, timedelta
import random

random.seed(42)

def seed_demo_data():
    if Category.query.count() > 0:
        return

    # Categories
    categories = [
        # Income
        Category(name='Salary', type='income', color='#10b981', icon='briefcase'),
        Category(name='Freelance', type='income', color='#06b6d4', icon='laptop'),
        Category(name='Investment Return', type='income', color='#8b5cf6', icon='trending-up'),
        Category(name='Other Income', type='income', color='#3b82f6', icon='plus-circle'),
        # Expense
        Category(name='Food & Dining', type='expense', color='#f59e0b', icon='utensils'),
        Category(name='Transportation', type='expense', color='#ef4444', icon='car'),
        Category(name='Utilities', type='expense', color='#6366f1', icon='zap'),
        Category(name='Entertainment', type='expense', color='#ec4899', icon='film'),
        Category(name='Health', type='expense', color='#14b8a6', icon='heart'),
        Category(name='Shopping', type='expense', color='#f97316', icon='shopping-bag'),
        Category(name='Education', type='expense', color='#84cc16', icon='book'),
        Category(name='Rent', type='expense', color='#a78bfa', icon='home'),
        Category(name='Subscriptions', type='expense', color='#fb7185', icon='refresh-cw'),
        Category(name='Savings Transfer', type='expense', color='#2dd4bf', icon='piggy-bank'),
    ]
    db.session.add_all(categories)
    db.session.commit()

    cat = {c.name: c for c in Category.query.all()}

    # Generate 6 months of realistic transactions
    today = date.today()
    start_date = date(today.year, today.month, 1) - timedelta(days=5*30)

    income_patterns = [
        ('Monthly Salary', 'Salary', 5500000),
        ('Freelance Project', 'Freelance', None),
        ('Investment Dividend', 'Investment Return', None),
    ]
    expense_patterns = [
        ('Rent Payment', 'Rent', 1500000),
        ('Internet Bill', 'Utilities', 220000),
        ('Electricity Bill', 'Utilities', 180000),
        ('Spotify Premium', 'Subscriptions', 54990),
        ('Netflix', 'Subscriptions', 54000),
    ]

    transactions = []
    current = start_date
    month_seed = 0

    while current <= today:
        # Salary on 1st of month
        if current.day == 1:
            transactions.append(Transaction(
                date=current,
                name='Monthly Salary',
                type='income',
                category_id=cat['Salary'].id,
                amount=5500000 + random.randint(-200000, 200000),
                payment_method='Bank Transfer',
                notes='Regular monthly salary'
            ))
            # Rent on 1st
            transactions.append(Transaction(
                date=current,
                name='Monthly Rent',
                type='expense',
                category_id=cat['Rent'].id,
                amount=1500000,
                payment_method='Bank Transfer',
                notes='Monthly apartment rent'
            ))
            transactions.append(Transaction(
                date=current,
                name='Electricity Bill',
                type='expense',
                category_id=cat['Utilities'].id,
                amount=random.randint(140000, 220000),
                payment_method='Bank Transfer',
                notes=''
            ))
            transactions.append(Transaction(
                date=current,
                name='Internet Bill',
                type='expense',
                category_id=cat['Utilities'].id,
                amount=220000,
                payment_method='Bank Transfer',
                notes=''
            ))
            month_seed += 1

        # Freelance income sometimes
        if current.day == 15 and random.random() > 0.4:
            transactions.append(Transaction(
                date=current,
                name='Freelance Web Project',
                type='income',
                category_id=cat['Freelance'].id,
                amount=random.randint(500000, 2000000),
                payment_method='Bank Transfer',
                notes='Freelance client payment'
            ))

        # Subscriptions on 5th
        if current.day == 5:
            transactions.append(Transaction(
                date=current,
                name='Netflix Subscription',
                type='expense',
                category_id=cat['Subscriptions'].id,
                amount=54000,
                payment_method='Credit Card',
                notes=''
            ))
            transactions.append(Transaction(
                date=current,
                name='Spotify Premium',
                type='expense',
                category_id=cat['Subscriptions'].id,
                amount=54990,
                payment_method='Credit Card',
                notes=''
            ))

        # Daily expenses
        if random.random() > 0.2:
            transactions.append(Transaction(
                date=current,
                name=random.choice(['Lunch', 'Dinner', 'Breakfast Cafe', 'Coffee Shop', 'Restaurant', 'Food Delivery']),
                type='expense',
                category_id=cat['Food & Dining'].id,
                amount=random.randint(25000, 120000),
                payment_method=random.choice(['Cash', 'Digital Wallet', 'Debit Card']),
                notes=''
            ))
        if random.random() > 0.5:
            transactions.append(Transaction(
                date=current,
                name=random.choice(['Grab/Gojek', 'Commuter Line', 'Bus Ticket', 'Parking', 'Fuel']),
                type='expense',
                category_id=cat['Transportation'].id,
                amount=random.randint(10000, 80000),
                payment_method=random.choice(['Cash', 'Digital Wallet']),
                notes=''
            ))
        if random.random() > 0.8:
            transactions.append(Transaction(
                date=current,
                name=random.choice(['Shopee Purchase', 'Tokopedia Order', 'Clothing', 'Accessories']),
                type='expense',
                category_id=cat['Shopping'].id,
                amount=random.randint(50000, 400000),
                payment_method=random.choice(['Credit Card', 'Digital Wallet', 'Bank Transfer']),
                notes=''
            ))
        if random.random() > 0.85:
            transactions.append(Transaction(
                date=current,
                name=random.choice(['Cinema', 'Game Purchase', 'Concert Ticket', 'Event Ticket']),
                type='expense',
                category_id=cat['Entertainment'].id,
                amount=random.randint(50000, 250000),
                payment_method=random.choice(['Credit Card', 'Cash']),
                notes=''
            ))
        if random.random() > 0.9:
            transactions.append(Transaction(
                date=current,
                name=random.choice(['Pharmacy', 'Doctor Visit', 'Vitamins', 'Health Check']),
                type='expense',
                category_id=cat['Health'].id,
                amount=random.randint(30000, 300000),
                payment_method=random.choice(['Cash', 'Insurance', 'Debit Card']),
                notes=''
            ))
        if random.random() > 0.92:
            transactions.append(Transaction(
                date=current,
                name=random.choice(['Online Course', 'Book Purchase', 'Udemy Course', 'Workshop']),
                type='expense',
                category_id=cat['Education'].id,
                amount=random.randint(50000, 500000),
                payment_method=random.choice(['Credit Card', 'Bank Transfer']),
                notes=''
            ))

        current += timedelta(days=1)

    db.session.add_all(transactions)
    db.session.commit()

    # Saving Goal
    goal = SavingGoal(
        name='Apple Watch Ultra 2',
        target_amount=11999000,
        current_amount=3500000,
        initial_amount=1000000,
        target_date=date(today.year + 1, 6, 30),
        is_active=True
    )
    db.session.add(goal)
    db.session.commit()

    # Saving deposits
    deposits = []
    dep_date = start_date
    running = 1000000.0
    while dep_date <= today and running < 3500000:
        if dep_date.day == 20:
            amt = random.randint(200000, 500000)
            running = min(running + amt, 3500000)
            deposits.append(SavingDeposit(
                goal_id=goal.id,
                amount=amt,
                date=dep_date,
                notes='Monthly saving deposit'
            ))
        dep_date += timedelta(days=1)
    db.session.add_all(deposits)

    # Budgets for current month
    budget_data = [
        ('Food & Dining', 1200000),
        ('Transportation', 500000),
        ('Utilities', 500000),
        ('Entertainment', 300000),
        ('Health', 300000),
        ('Shopping', 600000),
        ('Education', 400000),
        ('Subscriptions', 150000),
    ]
    budgets = []
    for cat_name, amount in budget_data:
        if cat_name in cat:
            budgets.append(Budget(
                category_id=cat[cat_name].id,
                amount=amount,
                month=today.month,
                year=today.year
            ))
    db.session.add_all(budgets)

    # App settings
    settings = [
        AppSettings(key='currency', value='IDR'),
        AppSettings(key='currency_symbol', value='Rp'),
        AppSettings(key='user_name', value='Demo User'),
        AppSettings(key='demo_data_seeded', value='true'),
    ]
    db.session.add_all(settings)
    db.session.commit()
    print("✅ Demo data seeded successfully.")
