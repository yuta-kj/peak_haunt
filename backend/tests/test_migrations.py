from alembic.config import Config
from alembic.script import ScriptDirectory


def test_migration_chain_reaches_refresh_tokens() -> None:
    config = Config("alembic.ini")
    script = ScriptDirectory.from_config(config)
    revisions = list(script.walk_revisions())
    revision_ids = {revision.revision for revision in revisions}

    assert "20261225_0001" in revision_ids
    assert "20261225_0002" in revision_ids
    assert "20261225_0003" in revision_ids
    assert "20261225_0004" in revision_ids
    assert "20261226_0005" in revision_ids
    assert "20261226_0006" in revision_ids
