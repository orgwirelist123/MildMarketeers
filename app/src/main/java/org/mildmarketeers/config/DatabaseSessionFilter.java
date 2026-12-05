package org.mildmarketeers.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.example.database.DatabaseConnection;
import org.mildmarketeers.controller.DatabaseLoginController;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/** Binds one database selection for the entire API request. */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 20)
public class DatabaseSessionFilter extends OncePerRequestFilter {

	@Override
	protected void doFilterInternal(
			HttpServletRequest request,
			HttpServletResponse response,
			FilterChain chain) throws ServletException, IOException {

		String path = request.getServletPath();

		if (!path.startsWith("/api/")) {
			chain.doFilter(request, response);
			return;
		}

		response.setHeader("Cache-Control", "no-store");

		if (path.equals("/api/database/connection")
		    || path.equals("/api/database/connection/desktop")) {
			chain.doFilter(request, response);
			return;
		}

		var selection =
				DatabaseLoginController.selected(request.getSession(false));

		if (selection == null) {
			reject(response, 401, "DATABASE_LOGIN_REQUIRED",
					"Connect to a business database first.");
			return;
		}

		if (!selection.id().equals(request.getHeader("X-MM-Connection"))) {
			reject(response, 409, "DATABASE_CHANGED",
					"The database connection changed. Reconnect before continuing.");
			return;
		}

		DatabaseConnection.bind(selection::open);

		try {
			chain.doFilter(request, response);
		} finally {
			DatabaseConnection.clear();
		}
	}

	private static void reject(
			HttpServletResponse response,
			int status,
			String code,
			String message) throws IOException {

		response.setStatus(status);
		response.setContentType("application/json");
		response.getWriter().write(
				"{\"code\":\"" + code + "\",\"message\":\"" + message + "\"}");
	}
}