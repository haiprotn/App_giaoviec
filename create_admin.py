import asyncio
from app.core.database import AsyncSessionLocal
from app.models.user import User
from app.core.security import hash_password
import uuid

async def create_admin():
    async with AsyncSessionLocal() as db:
        user = User(
            id=uuid.uuid4(),
            full_name="Admin",
            phone="0909000000",
            password_hash=hash_password("admin123"),
            role="admin",
        )
        db.add(user)
        await db.commit()
        print("Admin tao thanh cong! Phone: 0909000000 / Pass: admin123")

asyncio.run(create_admin())
