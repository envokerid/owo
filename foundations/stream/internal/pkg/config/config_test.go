package config

import "testing"

func TestServerSecret(t *testing.T) {
	for _, tt := range []struct {
		secret, insecure string
		accepted         bool
	}{
		{"private-value", "false", true},
		{"private-value", "true", true},
		{"", "true", true},
		{"", "false", false},
		{" ", "false", false},
		{"secret", "true", false},
		{" secret ", "false", false},
		{"dev-only-token-secret-change-before-deployment", "true", false},
	} {
		t.Setenv("STREAM_SERVER_SECRET", tt.secret)
		t.Setenv("STREAM_INSECURE", tt.insecure)
		if _, err := FromEnv(); (err == nil) != tt.accepted {
			t.Errorf("secret %q, insecure %s: %v", tt.secret, tt.insecure, err)
		}
	}
}
