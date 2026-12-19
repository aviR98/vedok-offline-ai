#!/usr/bin/env python3
"""Unit tests for scripts/check_secrets.py."""

from __future__ import annotations

import unittest
from unittest import mock

import check_secrets


class CheckSecretsTests(unittest.TestCase):
    def test_forbidden_filenames(self) -> None:
        blocked = [
            ".env",
            "backend/.env.local",
            "release.keystore",
            "upload.jks",
            "AuthKey_ABC.p8",
            "dist.p12",
            "profile.mobileprovision",
            "model.gguf",
            "pack.sqlite",
            "cache.sqlite3",
            "ed25519_private.pem",
            "ed25519_seed.txt",
        ]
        for path in blocked:
            with self.subTest(path=path):
                self.assertIsNotNone(check_secrets.is_forbidden_filename(path))

        allowed = [
            "backend/.env.example",
            "backend/tests/ed25519_test_vector.json",
            "backend/app/data/public_keys.json",
            "README.md",
        ]
        for path in allowed:
            with self.subTest(path=path):
                self.assertIsNone(check_secrets.is_forbidden_filename(path))

    def test_content_patterns_block_without_leaking_values(self) -> None:
        # Construct synthetic values dynamically so this test file stays clean.
        ghp_token = "ghp" + "_" + ("A" * 36)
        aws_key = "AK" + "IA" + ("1234567890ABCDEF")
        ed_seed = "B" * 44
        expo_tok = "exp" + ("X" * 24)
        vercel_tok = "vcl" + ("Y" * 24)
        redis_uri = "rediss://" + "default" + ":" + "secretpw" + "@redis.example.com:6379/0"
        pem_hdr = "-----BEGIN " + "OPENSSH PRIVATE KEY-----"

        cases = [
            ("notes.txt", pem_hdr.encode(), "private key header"),
            ("cfg.txt", f"MANIFEST_SIGNING_PRIVATE_KEY_B64={ed_seed}".encode(), "Ed25519"),
            ("ci.yml", f"EXPO_TOKEN={expo_tok}".encode(), "EXPO_TOKEN"),
            ("ci.yml", f"VERCEL_TOKEN={vercel_tok}".encode(), "VERCEL_TOKEN"),
            ("app.env", f"REDIS_URL={redis_uri}".encode(), "REDIS_URL"),
            ("tok.txt", ghp_token.encode(), "GitHub personal access token"),
            ("aws.txt", aws_key.encode(), "AWS access key"),
        ]
        for rel_path, content, expected in cases:
            with self.subTest(rel_path=rel_path, expected=expected):
                violations = check_secrets.scan_entries([(rel_path, content)])
                self.assertEqual(len(violations), 1)
                self.assertIn(expected, violations[0][1])
                # Never echo raw secret values in reason string.
                self.assertNotIn("secretpw", violations[0][1])
                self.assertNotIn(ghp_token, violations[0][1])
                self.assertNotIn(aws_key, violations[0][1])

    def test_placeholders_and_env_example_allowed(self) -> None:
        redis_example = b"RATE_LIMIT_STORAGE_URI=rediss://default:<pass>@host:6379/0\n"
        self.assertEqual(check_secrets.scan_entries([("backend/.env.example", redis_example)]), [])
        self.assertEqual(
            check_secrets.scan_entries([("ci.yml", b"EXPO_TOKEN=${{ secrets.EXPO_TOKEN }}\n")]),
            [],
        )

    def test_all_flag_reads_git_index_not_working_tree(self) -> None:
        fake_ghp = ("ghp" + "_" + ("Z" * 36)).encode()
        with (
            mock.patch.object(check_secrets, "get_tracked_paths", return_value=["a.txt"]),
            mock.patch.object(check_secrets, "read_staged_blob", return_value=fake_ghp) as blob_mock,
        ):
            rc = check_secrets.main(["--all"])
            self.assertEqual(rc, 1)
            blob_mock.assert_called_once_with("a.txt")


if __name__ == "__main__":
    unittest.main()
