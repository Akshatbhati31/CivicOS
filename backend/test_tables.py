import sqlalchemy as sa
engine = sa.create_engine('sqlite:///./test.db')
conn = engine.connect()
rows = conn.execute(sa.text("SELECT name FROM sqlite_master WHERE type='table'")).fetchall()
print([r[0] for r in rows])
