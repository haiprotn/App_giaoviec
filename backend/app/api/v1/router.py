from fastapi import APIRouter

from app.api.v1.endpoints import (
    auth, users, workers, projects, customers, project_categories,
    tasks, attendance, materials,
    costs, invoices, reports, mobile
)

api_router = APIRouter()

api_router.include_router(auth.router,               prefix="/auth",               tags=["Auth"])
api_router.include_router(users.router,              prefix="/users",              tags=["Users"])
api_router.include_router(customers.router,          prefix="/customers",          tags=["Customers"])
api_router.include_router(project_categories.router, prefix="/project-categories", tags=["ProjectCategories"])
api_router.include_router(workers.router,            prefix="/workers",            tags=["Workers"])
api_router.include_router(projects.router,           prefix="/projects",           tags=["Projects"])
api_router.include_router(tasks.router,              prefix="/tasks",              tags=["Tasks"])
api_router.include_router(attendance.router,         prefix="/attendance",         tags=["Attendance"])
api_router.include_router(materials.router,          prefix="/materials",          tags=["Materials"])
api_router.include_router(costs.router,              prefix="/costs",              tags=["Costs"])
api_router.include_router(invoices.router,           prefix="/invoices",           tags=["Invoices"])
api_router.include_router(reports.router,            prefix="/reports",            tags=["Reports"])
api_router.include_router(mobile.router,             prefix="/mobile",             tags=["Mobile"])
