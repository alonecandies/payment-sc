#!/usr/bin/env python3
"""Anthropic API health check script."""

import time
from datetime import datetime
import sys

try:
    from anthropic import Anthropic

    # Record start time
    start_time = time.time()
    timestamp = datetime.now().isoformat()

    # Initialize client
    client = Anthropic()

    # Make minimal API call
    response = client.messages.create(
        model="claude-opus-4-7",
        max_tokens=10,
        messages=[{"role": "user", "content": "ping"}]
    )

    # Calculate response time
    response_time = time.time() - start_time

    # Output result
    print(f"[{timestamp}] Health check: OK (response time: {response_time:.2f}s)")
    sys.exit(0)

except Exception as e:
    timestamp = datetime.now().isoformat()
    print(f"[{timestamp}] Health check: FAILED ({str(e)})")
    sys.exit(1)
