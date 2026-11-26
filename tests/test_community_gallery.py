import unittest
from unittest.mock import patch
from uuid import UUID

import httpx
from fastapi import FastAPI
from fastapi.testclient import TestClient

from server import shared_photos


class CommunityGalleryTest(unittest.TestCase):
    def test_next_page_keeps_photos_with_the_same_timestamp(self):
        stamp = "2026-11-25T12:00:00+00:00"
        rows = [
            {"id": str(UUID(int=n)), "photo_url": f"/photos/{n}.jpg", "created_at": stamp}
            for n in range(21, 0, -1)
        ]
        last_id = rows[19]["id"]

        def supabase(request):
            query = request.url.params
            self.assertEqual(query["mission_id"], "eq.m003")
            self.assertEqual(query["order"], "created_at.desc,id.desc")
            if "or" in query:
                self.assertEqual(query["or"], f'(created_at.lt."{stamp}",and(created_at.eq."{stamp}",id.lt.{last_id}))')
                return httpx.Response(200, json=rows[20:])
            if query["limit"] == "20":
                return httpx.Response(200, json=rows[:20])
            self.assertEqual(query["limit"], "21")
            self.assertEqual(request.headers["prefer"], "count=exact")
            return httpx.Response(200, headers={"Content-Range": "0-20/21"}, json=rows)

        def client():
            return httpx.Client(base_url="http://test", transport=httpx.MockTransport(supabase))

        app = FastAPI()
        app.include_router(shared_photos.router)
        path = "/missions/m003/photos"
        with patch.object(shared_photos, "supabase_client", client), TestClient(app) as api:
            first = api.get(path, params={"paged": True}).json()
            self.assertEqual(first["total"], 21)
            self.assertEqual(first["nextCursor"], {"createdAt": stamp, "id": last_id})
            self.assertEqual(api.get(path).json(), first["photos"])
            second = api.get(path, params={"paged": True, "before": stamp, "before_id": last_id}).json()
            self.assertIsNone(second["nextCursor"])
            self.assertEqual([p["photoUrl"] for p in first["photos"] + second["photos"]], [r["photo_url"] for r in rows])
            self.assertEqual(api.get(path, params={"paged": True, "before": stamp}).status_code, 422)
