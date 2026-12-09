package pincode_test

import (
	"testing"

	"ams3d/internal/pincode"
)

func TestMatchPatternScore(t *testing.T) {
	if s := pincode.MatchPatternScore("560001", "560001"); s != 1000 {
		t.Fatalf("exact match score = %d, want 1000", s)
	}
	sLong := pincode.MatchPatternScore("5600*", "560001")
	sShort := pincode.MatchPatternScore("56*", "560001")
	sWild := pincode.MatchPatternScore("*", "560001")
	if !(sLong > sShort && sShort > sWild && sWild == 1) {
		t.Fatalf("unexpected score hierarchy: long=%d short=%d wild=%d", sLong, sShort, sWild)
	}
	if s := pincode.MatchPatternScore("400*", "560001"); s != -1 {
		t.Fatalf("non-match score = %d, want -1", s)
	}
}
