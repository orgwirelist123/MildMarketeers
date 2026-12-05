package org.mildmarketeers.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

/** Connects the Windows launcher to its own local database. */
@RestController
public class DesktopLoginController {

	private final DatabaseLoginController loginController;

	public DesktopLoginController(DatabaseLoginController loginController) {
		this.loginController = loginController;
	}

	@PostMapping("/api/database/connection/desktop")
	public ResponseEntity<?> connect(
			@RequestHeader(value = "X-MM-Desktop", required = false) String token,
			HttpServletRequest request) {

		String expected = System.getenv("MM_DESKTOP_TOKEN");

		if (expected == null || !expected.matches("[a-f0-9]{64}")) {
			return error(404, "Desktop startup is not enabled.");
		}

		if (!isLoopback(request.getRemoteAddr())
				|| !isLoopback(request.getLocalAddr())
				|| !"127.0.0.1".equals(request.getServerName())
				|| token == null
				|| !token.matches("[a-f0-9]{64}")
				|| !MessageDigest.isEqual(
						expected.getBytes(StandardCharsets.UTF_8),
						token.getBytes(StandardCharsets.UTF_8))) {
			return error(403, "Open the application using its Windows launcher.");
		}

		String password = System.getenv("MM_DESKTOP_DB_PASSWORD");
		String port = System.getenv("MM_DESKTOP_DB_PORT");

		if (password == null || password.isBlank() || port == null) {
			return error(503, "The local database startup settings are missing.");
		}

		var input = new DatabaseLoginController.LoginRequest();
		input.host = "127.0.0.1";
		input.database = "mildmarketeers_desktop";
		input.username = "mildmarketeers_desktop_app";
		input.password = password;

		try {
			input.port = Integer.parseInt(port);

			if (input.port < 1 || input.port > 65535) {
				throw new NumberFormatException();
			}
		} catch (NumberFormatException exception) {
			return error(503, "The local database port is invalid.");
		}

		HttpSession session = request.getSession(true);

		synchronized (session) {
			var current = DatabaseLoginController.selected(session);

			if (current != null) {
				// Preserve an existing database selection.
				return ResponseEntity.ok(current.info());
			}

			ResponseEntity<?> result = loginController.login(input, request);

			if (result.getStatusCode().is2xxSuccessful()) {
				// Keep the desktop session until logout or shutdown.
				session.setMaxInactiveInterval(-1);
			}

			return result;
		}
	}

	private static boolean isLoopback(String address) {
		return "127.0.0.1".equals(address)
				|| "::1".equals(address)
				|| "0:0:0:0:0:0:0:1".equals(address);
	}

	private static ResponseEntity<?> error(int status, String message) {
		return ResponseEntity.status(status).body(Map.of("message", message));
	}
}