"""plans that are a limit: at most this much a day

Revision ID: 0009
Revises: 0008
Create Date: 2026-12-29 15:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '0009'
down_revision: Union[str, Sequence[str], None] = '0008'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

# "IS NOT NULL" matters: a CHECK whose expression is NULL passes in SQL
BEFORE = (
    "(goal_type = 'days' AND target IS NULL)"
    " OR (goal_type = 'weekly_count' AND target IS NOT NULL AND target BETWEEN 1 AND 7)"
    " OR (goal_type = 'quantity' AND target IS NOT NULL AND target BETWEEN 1 AND 9999)"
)
# Only a limit may be 0: "none at all"
AFTER = (
    "(goal_type = 'days' AND target IS NULL AND at_most = 0)"
    " OR (goal_type = 'weekly_count' AND target IS NOT NULL AND target BETWEEN 1 AND 7 AND at_most = 0)"
    " OR (goal_type = 'quantity' AND target IS NOT NULL AND target BETWEEN 1 AND 9999 AND at_most = 0)"
    " OR (goal_type = 'quantity' AND target IS NOT NULL AND target BETWEEN 0 AND 9999 AND at_most = 1)"
)


def upgrade() -> None:
    """Upgrade schema."""
    # Existing plans are no limits, so they all satisfy the new check. Nothing refers to this
    # table; the rebuild touches no other
    with op.batch_alter_table('habit_schedules', schema=None) as batch_op:
        batch_op.add_column(sa.Column('at_most', sa.Boolean(), server_default=sa.text('0'), nullable=False))
        batch_op.drop_constraint('ck_habit_schedule_goal', type_='check')
        batch_op.create_check_constraint('ck_habit_schedule_goal', AFTER)


def downgrade() -> None:
    """Downgrade schema."""
    # A limit becomes an ordinary amount to reach, at least 1: the older version knows no other.
    # The amounts entered stay, but such days read the other way round there
    op.execute("UPDATE habit_schedules SET at_most = 0, target = max(target, 1) WHERE at_most = 1")
    with op.batch_alter_table('habit_schedules', schema=None) as batch_op:
        batch_op.drop_constraint('ck_habit_schedule_goal', type_='check')
        batch_op.create_check_constraint('ck_habit_schedule_goal', BEFORE)
        batch_op.drop_column('at_most')
