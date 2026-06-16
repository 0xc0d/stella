package db

import (
	"testing"

	"github.com/0xc0d/stella-web/internal/models"
)

func TestTagCRUD(t *testing.T) {
	d := testDB(t)
	id, err := d.CreateTag("politics")
	if err != nil {
		t.Fatalf("CreateTag: %v", err)
	}

	tags, err := d.ListTags()
	if err != nil {
		t.Fatalf("ListTags: %v", err)
	}
	if len(tags) != 1 || tags[0].Name != "politics" {
		t.Errorf("unexpected tags: %+v", tags)
	}

	err = d.DeleteTag(id)
	if err != nil {
		t.Fatalf("DeleteTag: %v", err)
	}
	tags, _ = d.ListTags()
	if len(tags) != 0 {
		t.Errorf("expected 0 tags after delete, got %d", len(tags))
	}
}

func TestSetPostTags(t *testing.T) {
	d := testDB(t)
	siteID := seedSite(t, d)
	postID, _ := d.InsertPost(models.Post{
		SiteID: siteID, Title: "Test", URL: "https://test.com/a",
		NormURL: "https://test.com/a", Date: "2026-01-01",
	})

	tagID1, _ := d.CreateTag("eu")
	tagID2, _ := d.CreateTag("politics")

	err := d.SetPostTags(postID, []int64{tagID1, tagID2})
	if err != nil {
		t.Fatalf("SetPostTags: %v", err)
	}

	tags, err := d.GetPostTags(postID)
	if err != nil {
		t.Fatalf("GetPostTags: %v", err)
	}
	if len(tags) != 2 {
		t.Errorf("expected 2 tags, got %d", len(tags))
	}
}
