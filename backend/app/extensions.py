"""
Shared extension instances. Import these from here everywhere (models.py,
auth.py, teammates' future blueprints) rather than instantiating a second
SQLAlchemy() — a second instance would not see these models.
"""
from flask_sqlalchemy import SQLAlchemy
from flask_bcrypt import Bcrypt
from flask_caching import Cache

db = SQLAlchemy()
bcrypt = Bcrypt()
cache = Cache()